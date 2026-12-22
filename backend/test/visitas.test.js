const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");

process.env.ML_CLIENT_ID = "app-de-prueba";
process.env.ML_CLIENT_SECRET = "secreto-de-prueba";
process.env.NIMA_API_KEY = "clave-de-prueba";

const fetchReal = globalThis.fetch;
let responder;
globalThis.fetch = (url, opciones) =>
  String(url).startsWith("https://api.mercadolibre.com")
    ? responder(String(url), opciones)
    : fetchReal(url, opciones);

const app = require("../server");
const { crearClienteVisitas, rangosDeConsulta, resumirVisitas } = require("../visitas");

const json = (status, data) => new Response(JSON.stringify(data), { status });
const tokenOk = () => json(200, { access_token: "token-ml", expires_in: 21600 });

function ventana(hasta, dias = 150) {
  const fin = Date.parse(hasta);
  const fecha = n => new Date(fin - n * 86400000).toISOString().slice(0, 10) + "T00:00:00Z";
  return {
    date_from: fecha(dias),
    date_to: fecha(0),
    results: Array.from({ length: dias }, (_, i) => ({ date: fecha(i + 1), total: 2 }))
  };
}

let servidor, base;
before(async () => {
  servidor = app.listen(0);
  await new Promise(listo => servidor.once("listening", listo));
  base = `http://127.0.0.1:${servidor.address().port}`;
});
after(() => servidor.close());
beforeEach(() => { responder = () => { throw new Error("llamada inesperada"); }; });

const pedir = (id, clave = "clave-de-prueba") =>
  fetchReal(`${base}/visitas/${id}`, { headers: { Authorization: `Bearer ${clave}` } });

test("suma 30 días y meses completos, sin el primer mes cortado", () => {
  const r = resumirVisitas(ventana("2026-06-15"));
  assert.equal(r.ultimos30Dias, 60);
  assert.deepEqual(r.meses.map(m => [m.mes, m.visitas]), [
    ["2026-02", 56], ["2026-03", 62], ["2026-04", 60], ["2026-05", 62], ["2026-06", 28]
  ]);
});

test("rechaza una clave incorrecta sin llamar a Mercado Libre", async () => {
  assert.equal((await pedir("MCO1", "otra")).status, 401);
  assert.equal((await fetchReal(`${base}/visitas/MCO1`)).status, 401);
});

test("rechaza códigos que no son de una publicación de Colombia", async () => {
  for (const id of ["MLA1", "MCOU12", "MCO1%2F..%2Fusers"]) {
    assert.equal((await pedir(id)).status, 400);
  }
});

test("un 403 de Mercado Libre se informa con su código", async () => {
  responder = url => url.endsWith("/oauth/token")
    ? tokenOk()
    : json(403, { code: "PA_UNAUTHORIZED_RESULT_FROM_POLICIES", message: "x" });
  const r = await pedir("MCO2");
  const texto = await r.text();
  assert.equal(r.status, 403);
  assert.equal(JSON.parse(texto).detalle.codigo, "PA_UNAUTHORIZED_RESULT_FROM_POLICIES");
  assert.ok(!texto.includes("token-ml"));
});

test("devuelve las visitas de la publicación pedida", async () => {
  responder = url => {
    assert.match(url, /\/items\/MCO3\/visits\/time_window\?last=150&unit=day$/);
    return json(200, ventana("2026-06-15"));
  };
  const r = await pedir("MCO3");
  assert.equal(r.status, 200);
  assert.equal((await r.json()).ultimos30Dias, 60);
});

test("comparte el token entre consultas y lo renueva ante un 401", async () => {
  let tokens = 0;
  let rechazar = false;
  const consultar = crearClienteVisitas({
    clientId: "a",
    clientSecret: "b",
    fetch: async (url, opciones) => {
      if (url.endsWith("/oauth/token")) {
        assert.equal(opciones.body.get("grant_type"), "client_credentials");
        tokens++;
        return tokenOk();
      }
      if (rechazar) { rechazar = false; return json(401, {}); }
      return json(200, ventana("2026-06-15"));
    }
  });
  await Promise.all([consultar("MCO1"), consultar("MCO2")]);
  await consultar("MCO3");
  assert.equal(tokens, 1);
  rechazar = true;
  await consultar("MCO1");
  assert.equal(tokens, 2);
});

test("distingue las credenciales rechazadas", async () => {
  const consultar = crearClienteVisitas({
    clientId: "a", clientSecret: "b", fetch: async () => json(400, { error: "invalid_client" })
  });
  await assert.rejects(consultar("MCO1"), { alPedirToken: true, codigo: "invalid_client" });
});

test("calcula los meses completos dentro de 150 días", () => {
  const { inicio30, desde, meses } = rangosDeConsulta(new Date("2026-12-22T15:00:00Z"));
  assert.equal(inicio30, "2026-11-22");
  assert.equal(desde, "2026-07-25");
  assert.deepEqual(meses.map(m => [m.desde, m.hasta, m.enCurso]), [
    ["2026-08-01", "2026-09-01", false], ["2026-09-01", "2026-10-01", false],
    ["2026-10-01", "2026-11-01", false], ["2026-11-01", "2026-12-01", false],
    ["2026-12-01", "2026-12-22", true]
  ]);
  assert.ok(rangosDeConsulta(new Date("2026-12-01T05:00:00Z")).meses.every(m => m.desde < m.hasta));
});

test("si time_window responde 403, usa la consulta por rangos", async () => {
  const consultar = crearClienteVisitas({
    clientId: "a", clientSecret: "b",
    fetch: async url => {
      if (url.endsWith("/oauth/token")) return tokenOk();
      if (url.includes("/time_window")) return json(403, { error: "forbidden" });
      assert.match(url, /\/items\/visits\?ids=MCO7&date_from=\d{4}-\d\d-\d\d&date_to=/);
      return json(200, { item_id: "MCO7", total_visits: 9 });
    }
  });
  const r = await consultar("MCO7");
  assert.equal(r.ultimos30Dias, 9);
  assert.ok(r.meses.length >= 4 && r.meses.every(m => m.visitas === 9));
});

test("si las dos vías responden 403, informa el primer error con dos consultas", async () => {
  let consultas = 0;
  const consultar = crearClienteVisitas({
    clientId: "a", clientSecret: "b",
    fetch: async url => {
      if (url.endsWith("/oauth/token")) return tokenOk();
      consultas++;
      return json(403, { error: url.includes("/time_window") ? "forbidden" : "otro" });
    }
  });
  await assert.rejects(consultar("MCO8"), { status: 403, codigo: "forbidden" });
  assert.equal(consultas, 2);
});
