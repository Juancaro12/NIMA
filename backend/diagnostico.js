// Temporal: registra qué responde Mercado Libre sobre publicaciones ajenas.
// Solo escribe estados, totales y fechas; ningún token ni texto de opiniones.
const RUTAS = [
  "/reviews/item/MCO2191277251?limit=50",
  "/reviews/item/MCO1155108347?limit=50",
  "/reviews/item/MCO3876706890?limit=50",
  "/reviews/item/MCO3876706890?limit=50&catalog_product_id=MCO68362921",
  "/reviews/item/MCO3876706890?limit=100&catalog_product_id=MCO68362921",
  "/reviews/item/MCO3876706890?limit=50&offset=50&catalog_product_id=MCO68362921",
  "/highlights/MCO/category/MCO166171",
  "/highlights/MCO/category/MCO1574",
  "/items/MCO2191277251",
  "/products/MCO68362921/items",
  "/trends/MCO/MCO166171"
];

module.exports = async ({ consultar }) => {
  for (const ruta of RUTAS) {
    try {
      const { data } = await consultar(ruta);
      const resumen = data.reviews
        ? {
            paging: data.paging,
            n: data.reviews.length,
            fechas: data.reviews.slice(0, 12).map(r =>
              `${String(r.date_created).slice(0, 10)}/${String(r.buying_date).slice(0, 10)}`)
          }
        : data.content || (Array.isArray(data) ? data.slice(0, 3) : Object.keys(data));
      console.log("DIAG", ruta, JSON.stringify(resumen).slice(0, 900));
    } catch (err) {
      console.log("DIAG", ruta, "ERROR", err.status, err.codigo, err.message);
    }
  }
};
