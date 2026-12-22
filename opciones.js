const form = document.getElementById('form');
const status = document.getElementById('status');

chrome.storage.local.get('apiKey').then(({ apiKey }) => {
  form.apiKey.value = apiKey || '';
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  await chrome.storage.local.set({ apiKey: form.apiKey.value.trim() });
  status.textContent = 'Guardado. Recarga la publicación de Mercado Libre para ver sus visitas.';
});
