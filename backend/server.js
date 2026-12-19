
const express = require("express");
const cors = require("cors");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;

const CLIENT_ID = process.env.ML_CLIENT_ID;
const CLIENT_SECRET = process.env.ML_CLIENT_SECRET;
const REDIRECT_URI = process.env.ML_REDIRECT_URI;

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

    // No guardar ni mostrar tokens en esta etapa de pruebas.
    console.log("NIMA: usuario de prueba autorizado", userData.id);

    res.send(`
      <html>
        <head><title>NIMA - OAuth</title></head>
        <body style="font-family:Arial;padding:35px">
          <h1>¡NIMA conectado!</h1>
          <p>La autorización de Mercado Libre fue exitosa.</p>
          <p>Usuario de prueba: ${String(userData.id)}</p>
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

app.listen(PORT, "0.0.0.0", () => {
  console.log(`NIMA API escuchando en puerto ${PORT}`);
});

