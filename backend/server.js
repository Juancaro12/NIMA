
const express = require("express");
const cors = require("cors");
const crypto = require("crypto");
const { crearClienteVisitas } = require("./visitas");

const app = express();
const PORT = process.env.PORT || 3000;

const CLIENT_ID = process.env.ML_CLIENT_ID;
const CLIENT_SECRET = process.env.ML_CLIENT_SECRET;
const REDIRECT_URI = process.env.ML_REDIRECT_URI;
// Clave que la extensión envía para usar las rutas de datos.
const NIMA_API_KEY = process.env.NIMA_API_KEY;

const mercadoLibre = crearClienteVisitas({
  clientId: CLIENT_ID,
  clientSecret: CLIENT_SECRET
});

app.use(cors());
app.use(express.json());

// Almacenamiento temporal: SOLO para pruebas.
// Se perderá cuando Render reinicie el servidor.
const pendingAuth = new Map();

function cleanExpiredStates() {
  const now = Date.now();

  for (const [state, data] of pendingAuth.entries()) {
    if (now - data.createdAt > 10 * 60 * 1000) {
      pendingAuth.delete(state);
    }
  }
}

// Página principal
app.get("/", (req, res) => {
  res.json({
    app: "NIMA API",
    status: "online"
  });
});

// Comprobar servidor
app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

function exigirClave(req, res, next) {
  if (!NIMA_API_KEY || !CLIENT_ID || !CLIENT_SECRET) {
    return res.status(503).json({
      error: "sin_configurar",
      mensaje: "Faltan variables de configuración en Render."
    });
  }

  const hash = valor => crypto.createHash("sha256").update(valor).digest();
  const recibida = (req.get("Authorization") || "").replace(/^Bearer /, "");

  if (!crypto.timingSafeEqual(hash(recibida), hash(NIMA_API_KEY))) {
    return res.status(401).json({
      error: "clave_invalida",
      mensaje: "La clave de NIMA no es correcta."
    });
  }

  next();
}

// Visitas mensuales de una publicación
app.get("/visitas/:itemId", exigirClave, async (req, res) => {
  const { itemId } = req.params;

  if (!/^MCO\d{1,15}$/.test(itemId)) {
    return res.status(400).json({
      error: "publicacion_invalida",
      mensaje: "El código de la publicación no es válido."
    });
  }

  try {
    res.json(await mercadoLibre.visitas(itemId));
  } catch (err) {
    console.error("Error consultando visitas:", itemId, err.acceso, err.status, err.codigo, err.message);

    // El código original de Mercado Libre ayuda a saber qué permiso falta.
    const detalle = { estado: err.status || null, codigo: err.codigo || null, acceso: err.acceso || null };

    if (err.alPedirToken) {
      return res.status(502).json({
        error: "acceso_rechazado",
        mensaje: "Mercado Libre no aceptó las credenciales de la aplicación.",
        detalle
      });
    }
    if (err.status === 403) {
      return res.status(403).json({
        error: "sin_permiso",
        mensaje: "Mercado Libre no permite ver las visitas de esta publicación.",
        detalle
      });
    }
    if (err.status === 404) {
      return res.status(404).json({
        error: "no_encontrada",
        mensaje: "Mercado Libre no encontró esta publicación.",
        detalle
      });
    }
    res.status(502).json({
      error: "mercado_libre",
      mensaje: "Mercado Libre no respondió bien. Inténtalo de nuevo en unos minutos.",
      detalle
    });
  }
});

// Iniciar OAuth con PKCE
app.get("/oauth/mercadolibre", (req, res) => {
  if (!CLIENT_ID || !CLIENT_SECRET || !REDIRECT_URI) {
    return res.status(500).send(
      "Faltan variables de configuración en Render."
    );
  }

  cleanExpiredStates();

  const state = crypto.randomBytes(32).toString("hex");

  const codeVerifier = crypto
    .randomBytes(32)
    .toString("base64url");

  const codeChallenge = crypto
    .createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");

  pendingAuth.set(state, {
    codeVerifier,
    createdAt: Date.now()
  });

  const authorizationUrl = new URL(
    "https://auth.mercadolibre.com.co/authorization"
  );

  authorizationUrl.searchParams.set("response_type", "code");
  authorizationUrl.searchParams.set("client_id", CLIENT_ID);
  authorizationUrl.searchParams.set("redirect_uri", REDIRECT_URI);
  authorizationUrl.searchParams.set("state", state);
  authorizationUrl.searchParams.set("code_challenge", codeChallenge);
  authorizationUrl.searchParams.set("code_challenge_method", "S256");

  res.redirect(authorizationUrl.toString());
});

// Recibir autorización
app.get("/oauth/mercadolibre/callback", async (req, res) => {
  const { code, state, error } = req.query;

  if (error) {
    return res.status(400).send(
      "Mercado Libre rechazó la autorización."
    );
  }

  if (typeof state !== "string" || typeof code !== "string") {
    return res.status(400).send(
      "Faltan parámetros de autorización."
    );
  }

  const pending = pendingAuth.get(state);

  if (!pending) {
    return res.status(400).send(
      "Estado OAuth inválido o vencido. Inicia nuevamente la conexión desde NIMA."
    );
  }

  pendingAuth.delete(state);

  if (Date.now() - pending.createdAt > 10 * 60 * 1000) {
    return res.status(400).send(
      "La autorización ha caducado. Inténtalo nuevamente."
    );
  }

  try {
    // Se consulta antes del intercambio para no pedir otro token después.
    const duenio = await mercadoLibre.idDuenio();

    const tokenResponse = await fetch(
      "https://api.mercadolibre.com/oauth/token",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "Accept": "application/json"
        },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          client_id: CLIENT_ID,
          client_secret: CLIENT_SECRET,
          code,
          redirect_uri: REDIRECT_URI,
          code_verifier: pending.codeVerifier
        })
      }
    );

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok) {
      console.error("Error al intercambiar autorización:", tokenData);
      return res.status(400).send(
        "No se pudo completar el intercambio OAuth. Revisa la configuración."
      );
    }

    // Consultar identidad del usuario autorizado
    const userResponse = await fetch(
      "https://api.mercadolibre.com/users/me",
      {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`
        }
      }
    );

    const userData = await userResponse.json();

    if (!userResponse.ok) {
      console.error("Error consultando usuario:", userData);
      return res.status(400).send(
        "Autorización recibida, pero no se pudo consultar el usuario."
      );
    }

    // Esta ruta es pública: solo se usa la cuenta dueña de la aplicación.
    if (!duenio || String(userData.id) !== duenio) {
      return res.status(403).send(
        "Por ahora NIMA solo acepta la cuenta dueña de la aplicación."
      );
    }

    // El token se guarda solo en memoria y nunca se muestra.
    mercadoLibre.conectarCuenta(tokenData);
    console.log("NIMA: cuenta conectada", userData.id);

    res.send(`
      <html>
        <head><title>NIMA - OAuth</title></head>
        <body style="font-family:Arial;padding:35px">
          <h1>¡NIMA conectado!</h1>
          <p>La autorización de Mercado Libre fue exitosa.</p>
          <p>Cuenta: ${String(userData.id)}</p>
          <p>Ya puedes cerrar esta ventana.</p>
        </body>
      </html>
    `);

  } catch (err) {
    console.error("Error OAuth:", err);
    res.status(500).send(
      "Error interno al procesar la autorización."
    );
  }
});

if (require.main === module) {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`NIMA API escuchando en puerto ${PORT}`);
    // Temporal: comprueba las consultas de visitas documentadas.
    require("./diagnostico")(mercadoLibre).catch((err) => console.log("DIAG fallo", err.message));
  });
}

module.exports = app;

