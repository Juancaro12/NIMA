// Temporal: prueba una vez cada consulta de visitas documentada, con una
// publicación propia (control) y una ajena. Solo registra estado, código y total.
const API_URL = "https://api.mercadolibre.com";
const PAUSA_MS = 1500;

module.exports = async ({ obtenerToken, idDuenio }) => {
  const token = await obtenerToken();
  const casos = [
    { quien: "propia", item: "MCO2197284435", usuario: await idDuenio() },
    { quien: "ajena", item: "MCO1155108347", usuario: 1177592845 }
  ];

  for (const { quien, item, usuario } of casos) {
    const rutas = {
      "visits/items": `/visits/items?ids=${item}`,
      "items/visits con fechas": `/items/visits?ids=${item}&date_from=2026-11-01&date_to=2026-12-01`,
      "time_window con ending": `/items/${item}/visits/time_window?last=30&unit=day&ending=2026-12-01`,
      "usuario con fechas": `/users/${usuario}/items_visits?date_from=2026-11-01&date_to=2026-12-01`,
      "usuario time_window": `/users/${usuario}/items_visits/time_window?last=30&unit=day&ending=2026-12-01`
    };
    for (const [nombre, ruta] of Object.entries(rutas)) {
      try {
        const respuesta = await fetch(API_URL + ruta, {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(15000)
        });
        const data = await respuesta.json().catch(() => null);
        const dato = Array.isArray(data) ? data[0] : data;
        const detalle = respuesta.ok
          ? `total=${dato?.total_visits ?? dato?.[item]}`
          : `${data?.code || data?.error || ""} ${data?.message || ""}`;
        console.log(`DIAG ${quien} | ${nombre} | ${respuesta.status} ${detalle}`);
      } catch (err) {
        console.log(`DIAG ${quien} | ${nombre} | sin respuesta: ${err.message}`);
      }
      await new Promise((resolver) => setTimeout(resolver, PAUSA_MS));
    }
  }
};
