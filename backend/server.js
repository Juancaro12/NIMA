
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

const CLIENT_ID = process.env.ML_CLIENT_ID;
const CLIENT_SECRET = process.env.ML_CLIENT_SECRET;
const REDIRECT_URI = process.env.ML_REDIRECT_URI;

// Estado temporal de autorización.
// Para producción utilizaremos almacenamiento persistente.
const pendingAuth = new Map();

app.get("/", (req, res) => {
  res.json({
    app: "NIMA API",
    status: "online"
  });
});

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

// Iniciar autorización de Mercado Libre
app.get("/oauth/mercadolibre", (req, res) => {
  if (!CLIENT_ID || !REDIRECT_URI) {
    return res.status(500).json({
      error: "Falta configurar ML_CLIENT_ID o ML_REDIRECT_URI"
    });
  }

  const state = crypto.randomBytes(24).toString("hex");

  pendingAuth.set(state, {
    createdAt: Date.now()
  });

  const authorizationUrl = new URL(
    "https://auth.mercadolibre.com.co/authorization"
  );

  authorizationUrl.searchParams.set("response_type", "code");
  authorizationUrl.searchParams.set("client_id", CLIENT_ID);
  authorizationUrl.searchParams.set("redirect_uri", REDIRECT_URI);
  authorizationUrl.searchParams.set("state", state);

  res.redirect(authorizationUrl.toString());
});

// Recibir respuesta de Mercado Libre
app.get("/oauth/mercadolibre/callback", async (req, res) => {
  const { code, state, error } = req.query;

  if (error) {
    return res.status(400).send("Autorización rechazada.");
  }

  const pending = pendingAuth.get(state);

  if (!pending || Date.now() - pending.createdAt > 10 * 60 * 1000) {
    return res.status(400).send("Estado OAuth inválido o vencido.");
  }

  pendingAuth.delete(state);

  if (!code || !CLIENT_SECRET || !CLIENT_ID || !REDIRECT_URI) {
    return res.status(400).send("Falta información para completar OAuth.");
  }

  try {
    const response = await fetch(
      "https://api.mercadolibre.com/oauth/token",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          client_id: CLIENT_ID,
          client_secret: CLIENT_SECRET,
          code,
          redirect_uri: REDIRECT_URI
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Error OAuth:", data);
      return res.status(400).send("No fue posible obtener los tokens.");
    }

    // No enviar tokens al navegador.
    // En la siguiente etapa los guardaremos en almacenamiento seguro.
    console.log("Cuenta autorizada:", data.user_id);

    res.send("¡Mercado Libre autorizado correctamente en NIMA!");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error interno durante la autorización.");
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`NIMA API escuchando en puerto ${PORT}`);
});

