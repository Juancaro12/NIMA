const TOKEN_URL = "https://api.mercadolibre.com/oauth/token";
const API_URL = "https://api.mercadolibre.com";

// Mercado Libre permite consultar 150 días como máximo.
const DIAS_CONSULTA = 150;
const DIA_MS = 24 * 60 * 60 * 1000;
const ESPERA_MS = 15 * 1000;

class ErrorMercadoLibre extends Error {
  constructor(status, data) {
    super(data?.message || `Mercado Libre respondió ${status}`);
    this.status = status;
    this.codigo = data?.code || data?.error || null;
  }
}

// Convierte las visitas diarias en los últimos 30 días y en meses calendario.
function resumirVisitas(data) {
  const dias = (data.results || [])
    .map(({ date, total }) => ({ fecha: String(date).slice(0, 10), total: Number(total) || 0 }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));

  const desde = String(data.date_from).slice(0, 10);
  const hasta = String(data.date_to).slice(0, 10);
  const inicio30 = new Date(Date.parse(hasta) - 30 * DIA_MS).toISOString().slice(0, 10);

  const porMes = new Map();
  let ultimos30Dias = 0;

  for (const { fecha, total } of dias) {
    if (fecha >= inicio30) ultimos30Dias += total;

    const mes = fecha.slice(0, 7);
    // El primer mes suele llegar cortado: se omite para no mostrar una cifra parcial.
    if (`${mes}-01` < desde) continue;
    porMes.set(mes, (porMes.get(mes) || 0) + total);
  }

  const mesActual = new Date().toISOString().slice(0, 7);

  return {
    ultimos30Dias,
    meses: [...porMes].map(([mes, visitas]) => ({
      mes,
      visitas,
      enCurso: mes === mesActual
    })),
    desde,
    hasta
  };
}

// Últimos 30 días y meses calendario completos dentro del límite de 150 días.
function rangosDeConsulta(ahora) {
  const texto = fecha => new Date(fecha).toISOString().slice(0, 10);
  const hasta = texto(ahora);
  const desde = texto(ahora.getTime() - DIAS_CONSULTA * DIA_MS);
  const meses = [];

  for (let n = 0; ; n++) {
    const inicio = texto(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth() - n, 1));
    if (inicio < desde) break;
    const fin = texto(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth() - n + 1, 1));
    // El día 1 el mes en curso todavía no tiene un día completo que consultar.
    if (inicio === hasta) continue;
    meses.unshift({ mes: inicio.slice(0, 7), desde: inicio, hasta: n === 0 ? hasta : fin, enCurso: n === 0 });
  }

  return { inicio30: texto(ahora.getTime() - 30 * DIA_MS), desde, hasta, meses };
}

function crearClienteVisitas({ clientId, clientSecret, fetch = globalThis.fetch }) {
  // El token vive solo en memoria y nunca sale del servidor.
  let token = null;
  let solicitud = null;

  async function pedirToken() {
    const respuesta = await fetch(TOKEN_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Accept": "application/json"
      },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: clientId,
        client_secret: clientSecret
      }),
      signal: AbortSignal.timeout(ESPERA_MS)
    });
    const data = await respuesta.json().catch(() => null);

    if (!respuesta.ok || !data?.access_token) {
      const error = new ErrorMercadoLibre(respuesta.status, data);
      error.alPedirToken = true;
      throw error;
    }

    token = {
      valor: data.access_token,
      // Se renueva un minuto antes de que caduque.
      caduca: Date.now() + (Number(data.expires_in) || 0) * 1000 - 60 * 1000
    };
    return token.valor;
  }

  function obtenerToken() {
    if (token && Date.now() < token.caduca) return token.valor;
    // Las consultas simultáneas comparten una sola petición de token.
    solicitud ??= pedirToken().finally(() => { solicitud = null; });
    return solicitud;
  }

  async function consultar(ruta, reintentar = true) {
    const acceso = await obtenerToken();
    const respuesta = await fetch(`${API_URL}${ruta}`, {
      headers: { Authorization: `Bearer ${acceso}` },
      signal: AbortSignal.timeout(ESPERA_MS)
    });

    if (respuesta.status === 401 && reintentar) {
      if (token?.valor === acceso) token = null;
      return consultar(ruta, false);
    }

    const data = await respuesta.json().catch(() => null);
    if (!respuesta.ok || !data) throw new ErrorMercadoLibre(respuesta.status, data);
    return data;
  }

  async function visitasEntre(itemId, desde, hasta) {
    const data = await consultar(`/items/visits?ids=${itemId}&date_from=${desde}&date_to=${hasta}`);
    const total = Number((Array.isArray(data) ? data[0] : data)?.total_visits ?? NaN);
    if (Number.isNaN(total)) throw new ErrorMercadoLibre(502, { message: "Respuesta sin total_visits" });
    return total;
  }

  // Segunda vía: el recurso por rangos de fechas, con una consulta por mes.
  async function consultarPorRangos(itemId) {
    const { inicio30, desde, hasta, meses } = rangosDeConsulta(new Date());
    // Primero una sola consulta: si no hay acceso, no se hacen las demás.
    const ultimos30Dias = await visitasEntre(itemId, inicio30, hasta);
    const totales = await Promise.all(meses.map(m => visitasEntre(itemId, m.desde, m.hasta)));

    return {
      ultimos30Dias,
      meses: meses.map(({ mes, enCurso }, i) => ({ mes, visitas: totales[i], enCurso })),
      desde,
      hasta
    };
  }

  return async itemId => {
    try {
      const data = await consultar(`/items/${itemId}/visits/time_window?last=${DIAS_CONSULTA}&unit=day`);
      return { itemId, ...resumirVisitas(data) };
    } catch (err) {
      if (err.status !== 403 || err.alPedirToken) throw err;

      try {
        const resumen = await consultarPorRangos(itemId);
        console.log("Visitas obtenidas por rangos de fechas:", itemId);
        return { itemId, ...resumen };
      } catch (errRangos) {
        console.error("Tampoco por rangos de fechas:", itemId, errRangos.status, errRangos.codigo, errRangos.message);
        throw err;
      }
    }
  };
}

module.exports = { crearClienteVisitas, rangosDeConsulta, resumirVisitas };
