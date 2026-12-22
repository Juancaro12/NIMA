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

  async function consultar(itemId, reintentar = true) {
    const acceso = await obtenerToken();
    const respuesta = await fetch(
      `${API_URL}/items/${itemId}/visits/time_window?last=${DIAS_CONSULTA}&unit=day`,
      {
        headers: { Authorization: `Bearer ${acceso}` },
        signal: AbortSignal.timeout(ESPERA_MS)
      }
    );

    if (respuesta.status === 401 && reintentar) {
      if (token?.valor === acceso) token = null;
      return consultar(itemId, false);
    }

    const data = await respuesta.json().catch(() => null);
    if (!respuesta.ok || !data) throw new ErrorMercadoLibre(respuesta.status, data);
    return data;
  }

  return async itemId => ({ itemId, ...resumirVisitas(await consultar(itemId)) });
}

module.exports = { crearClienteVisitas, resumirVisitas };
