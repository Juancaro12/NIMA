// Consulta el servidor de NIMA. La clave se queda aquí y no llega a la página.
chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });

const API_URL = 'https://nima-api.onrender.com';
const TIMEOUT_MS = 90 * 1000;

async function getVisits(itemId) {
  const { apiKey } = await chrome.storage.local.get('apiKey');
  if (!apiKey) {
    return { error: 'sin_conectar', mensaje: 'Escribe tu clave de NIMA para ver las visitas.' };
  }

  try {
    const response = await fetch(`${API_URL}/visitas/${encodeURIComponent(itemId)}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
    const data = await response.json();
    return response.ok ? { data } : data;
  } catch {
    return { error: 'sin_respuesta', mensaje: 'El servidor de NIMA no respondió. Recarga la página para intentarlo de nuevo.' };
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'visitas') {
    getVisits(message.itemId).then(sendResponse);
    return true;
  }
  if (message?.type === 'opciones') chrome.runtime.openOptionsPage();
});
