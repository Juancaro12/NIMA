(() => {
  'use strict';

  const PANEL_ID = 'nima-panel';
  const COMMISSION_RULES = [
    { keywords: ['ropa', 'bolsas', 'equipaje', 'calzado', 'relojes', 'joyas', 'moda', 'carteras', 'morrales'], name: 'Ropa, Bolsas y Calzado', clasica: 16.5, premium: 20.0 },
    { keywords: ['computacion', 'celulares', 'telefonia', 'camaras', 'consolas'], name: 'Tecnología y Celulares', clasica: 12.0, premium: 15.5 },
    { keywords: ['electronica', 'audio', 'video', 'accesorios para vehiculos'], name: 'Electrónica y Vehículos', clasica: 14.0, premium: 17.5 },
    { keywords: ['hogar', 'muebles', 'jardin', 'deportes', 'fitness', 'herramientas', 'construccion'], name: 'Hogar, Deportes y Herramientas', clasica: 14.5, premium: 18.0 },
    { keywords: ['belleza', 'cuidado personal', 'salud', 'bebes', 'juguetes'], name: 'Belleza, Salud y Bebés', clasica: 15.0, premium: 18.5 }
  ];

  const normalize = (value) => (value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const formatNumber = (value) => Number(value).toLocaleString('es-CO');
  const formatCOP = (value) => '$' + Math.round(value).toLocaleString('es-CO');

  function detectCategory(text) {
    const clean = normalize(text);
    return COMMISSION_RULES.find(rule => rule.keywords.some(keyword => clean.includes(keyword))) ||
      { name: 'Categoría general', clasica: 15, premium: 18.5 };
  }

  function parseCompactNumber(raw) {
    if (!raw) return null;
    const value = normalize(raw).replace(/\s/g, '').replace(/\.(?=\d{3}(?:\D|$))/g, '').replace(',', '.');
    const match = value.match(/(\d+(?:\.\d+)?)(mil|k)?/);
    if (!match) return null;
    let number = Number(match[1]);
    if (match[2]) number *= 1000;
    return Number.isFinite(number) ? Math.round(number) : null;
  }

  function parseSales(text) {
    const match = normalize(text).match(/(?:mas de\s*)?([\d.,]+\s*(?:mil|k)?)\s*vendid/);
    return match ? parseCompactNumber(match[1]) : null;
  }

  function parseListingAgeMonths(text) {
    const clean = normalize(text);
    let match = clean.match(/publicado\s+hace\s+(\d+)\s+(dia|dias|semana|semanas|mes|meses|ano|anos)/);
    if (match) {
      const amount = Number(match[1]);
      const unit = match[2];
      if (unit.startsWith('dia')) return Math.max(1 / 30, amount / 30);
      if (unit.startsWith('semana')) return Math.max(1 / 30, amount / 4.345);
      if (unit.startsWith('ano')) return amount * 12;
      return Math.max(1, amount);
    }
    match = clean.match(/publicado\s+el\s+(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/);
    if (match) {
      const published = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
      const months = (Date.now() - published.getTime()) / (1000 * 60 * 60 * 24 * 30.4375);
      if (months >= 0) return Math.max(1 / 30, months);
    }
    return null;
  }

  function isProductPage() {
    return /\/p\//i.test(location.pathname) || /MCO-\d+/i.test(location.pathname) ||
      Boolean(document.querySelector('.ui-pdp-container, [data-testid="pdp-container"], .ui-pdp-gallery'));
  }

  function getBreadcrumbText() {
    return document.querySelector('.andes-breadcrumb, .ui-pdp-breadcrumb')?.innerText || document.title;
  }

  function removePanel() {
    document.getElementById(PANEL_ID)?.remove();
  }

  function createPanel(content, mode) {
    removePanel();
    const panel = document.createElement('aside');
    panel.id = PANEL_ID;
    panel.dataset.mode = mode;
    panel.innerHTML = `
      <header class="nima-header">
        <div class="nima-brand"><div class="nima-logo">NIMA</div><div class="nima-subtitle">INTELLIGENCE COMMERCE</div></div>
        <span class="nima-status">ANÁLISIS ACTIVO</span>
      </header>
      <main class="nima-body">${content}</main>
    `;
    document.body.appendChild(panel);
    return panel;
  }

  function renderCommission(category) {
    return `
      <section class="nima-section">
        <div class="nima-section-title">Comisión por tipo de publicación</div>
        <div class="nima-category">${category.name}</div>
        <div class="nima-stat"><span>Clásica</span><strong>${category.clasica}%</strong></div>
        <div class="nima-stat"><span>Premium</span><strong>${category.premium}%</strong></div>
        <p class="nima-note">Porcentajes de referencia configurados en NIMA. Verifica las tarifas vigentes en Mercado Libre.</p>
      </section>`;
  }

  function renderKeywords(title, entries, leader = false) {
    const tags = entries.length
      ? entries.map(([word, count]) => `<span class="nima-tag ${leader ? 'leader' : ''}">${word} <small>${count}</small></span>`).join('')
      : '<p class="nima-note">No se encontraron suficientes datos.</p>';
    return `<section class="nima-section"><div class="nima-section-title">${title}</div><div class="nima-tags">${tags}</div></section>`;
  }

  function analyzeSearchPage() {
    const items = [...document.querySelectorAll('ol.ui-search-layout > li.ui-search-layout__item, .ui-search-layout__item')];
    if (!items.length) return false;

    const prices = [];
    const generalWords = {};
    const leaderWords = {};
    const stopWords = new Set(['de', 'para', 'con', 'en', 'el', 'la', 'los', 'las', 'un', 'una', 'y', 'o', 'por', 'al', 'del', 'sin', 'x', 'mlc']);

    items.forEach(item => {
      const priceText = item.querySelector('.andes-money-amount__fraction')?.innerText || '';
      const price = parseInt(priceText.replace(/\D/g, ''), 10);
      if (price > 0) prices.push(price);
      const title = item.querySelector('h2, .poly-component__title')?.innerText?.trim() || '';
      const words = normalize(title).replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(word => word.length > 2 && !stopWords.has(word));
      [...new Set(words)].forEach(word => { generalWords[word] = (generalWords[word] || 0) + 1; });
      const sold = parseSales(item.innerText || '');
      if (sold !== null && sold > 0) [...new Set(words)].forEach(word => { leaderWords[word] = (leaderWords[word] || 0) + sold; });
    });

    if (!prices.length) return false;
    const avgPrice = Math.round(prices.reduce((sum, price) => sum + price, 0) / prices.length);
    const category = detectCategory(getBreadcrumbText());
    const topGeneral = Object.entries(generalWords).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const topLeaders = Object.entries(leaderWords).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([word, sold]) => [word, `~${formatNumber(sold)} uds.`]);

    const content = `
      <div class="nima-heading"><strong>Análisis de mercado</strong><span>Investigación de oportunidades comerciales</span></div>
      <div class="nima-grid">
        <div class="nima-metric"><span>Precio promedio</span><strong>${formatCOP(avgPrice)}</strong></div>
        <div class="nima-metric"><span>Publicaciones analizadas</span><strong>${formatNumber(prices.length)}</strong></div>
        <div class="nima-metric wide"><span>Rango de precios</span><strong>${formatCOP(Math.min(...prices))} – ${formatCOP(Math.max(...prices))}</strong></div>
      </div>
      ${renderCommission(category)}
      ${renderKeywords('Palabras clave de los líderes', topLeaders, true)}
      ${renderKeywords('Palabras clave generales', topGeneral)}
      <p class="nima-footnote">Selecciona una publicación para cambiar al análisis individual del producto.</p>
    `;
    createPanel(content, 'market');
    return true;
  }

  function getProductTitle() {
    return document.querySelector('.ui-pdp-title, h1[data-testid="title"], h1')?.innerText?.trim() || document.title;
  }

  // Código (MCO…) de la publicación abierta. En las páginas de catálogo la URL
  // trae el código del producto, no el de la publicación que se está mostrando.
  function getItemId() {
    const fromPath = location.pathname.match(/^\/MCO-?(\d+)/i);
    if (fromPath) return `MCO${fromPath[1]}`;
    const fromForm = document.querySelector('input[name="item_id"], input[name="itemId"]')?.value;
    if (/^MCO\d+$/.test(fromForm || '')) return fromForm;
    return location.hash.match(/[#&]wid=(MCO\d+)/)?.[1] || null;
  }

  function monthName(month) {
    const [year, number] = month.split('-').map(Number);
    return new Date(year, number - 1, 1).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
  }

  function renderVisits(data) {
    const max = Math.max(1, ...data.meses.map(({ visitas }) => visitas));
    const rows = [...data.meses].reverse().map(({ mes, visitas, enCurso }) => `
      <div class="nima-month">
        <div class="nima-month-label"><span>${escapeHTML(monthName(mes))}${enCurso ? ' (en curso)' : ''}</span><strong>${formatNumber(visitas)}</strong></div>
        <div class="nima-month-bar"><i style="width:${visitas / max * 100}%"></i></div>
      </div>`).join('');
    return `
      <div class="nima-visits-total"><strong>${formatNumber(data.ultimos30Dias)}</strong><span>visitas en los últimos 30 días</span></div>
      ${rows}
      <p class="nima-note">Datos de Mercado Libre hasta el ${escapeHTML(data.hasta)}.</p>`;
  }

  async function loadVisits(panel) {
    const box = panel.querySelector('#nima-visits');
    const itemId = getItemId();
    const showMessage = (text) => { box.innerHTML = `<p class="nima-note">${escapeHTML(text)}</p>`; };

    if (!itemId) {
      showMessage('No se pudo identificar esta publicación.');
      return;
    }
    let result;
    try {
      result = await chrome.runtime.sendMessage({ type: 'visitas', itemId });
    } catch {
      result = { error: 'extension', mensaje: 'NIMA se actualizó. Recarga esta página.' };
    }
    // Si se abrió otra publicación mientras tanto, este panel ya no está en la página.
    if (!panel.isConnected) return;

    if (result?.data) {
      box.innerHTML = renderVisits(result.data);
      return;
    }
    showMessage(result?.mensaje || 'No se pudieron consultar las visitas.');
    if (['sin_conectar', 'clave_invalida'].includes(result?.error)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'nima-back';
      button.textContent = 'Conectar NIMA';
      button.addEventListener('click', () => chrome.runtime.sendMessage({ type: 'opciones' }));
      box.append(button);
    }
  }

  const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  // Convierte «Hoy», «Ayer» o «Hace 3 semanas» en días aproximados.
  function parseDaysAgo(text) {
    const clean = normalize(text).trim();
    if (clean === 'hoy') return 0;
    if (clean === 'ayer') return 1;
    const match = clean.match(/^hace\s+(mas de\s+)?(\d+)\s+(minuto|hora|dia|semana|mes|ano)/);
    if (!match) return null;
    const days = { minuto: 0, hora: 0, dia: 1, semana: 7, mes: 30, ano: 365 }[match[3]] * Number(match[2]);
    // «Hace 1 mes» ya son más de 30 días, y «Hace 3 meses», más de 90.
    return match[1] || match[3] === 'mes' ? days + 1 : days;
  }

  // Opiniones visibles: hace cuántos días se escribió cada una y si es de Colombia.
  // Mercado Libre solo indica el país cuando mezcla opiniones de varios.
  function readReviews(root) {
    return [...root.querySelectorAll('.ui-review-capability-comments__comment')].map(comment => {
      const texts = [...comment.querySelectorAll('.ui-review-capability-comments__comment__date')].map(node => node.textContent.trim());
      const date = texts.find(text => parseDaysAgo(text) !== null);
      const country = texts.find(text => text && parseDaysAgo(text) === null);
      return date ? { date, days: parseDaysAgo(date), local: !country || normalize(country) === 'colombia' } : null;
    }).filter(Boolean);
  }

  function getSortButton() {
    return [...document.querySelectorAll('button')].find(button => button.textContent.trim() === 'Ordenar') || null;
  }

  const countRecent = (reviews, days) => reviews.filter(review => review.local && review.days <= days).length;

  // Ordena las opiniones por «Más recientes» con el propio menú de Mercado Libre
  // y las lee de la ventana que se abre. Sin ese orden aparecen primero las más
  // útiles, que suelen ser antiguas.
  async function readRecentReviews() {
    getSortButton().click();
    let option;
    for (let i = 0; i < 20 && !option; i++) {
      await wait(150);
      option = [...document.querySelectorAll('.ui-review-capability-dropdown__options')]
        .find(node => normalize(node.textContent).includes('mas recientes'));
    }
    if (!option) return null;
    option.click();

    const getDocument = () => {
      const frame = document.querySelector('#ui-pdp-iframe-reviews');
      return frame?.src.includes('orderCriteria=dateCreated') ? frame.contentDocument : null;
    };
    let reviews = [];
    for (let i = 0; i < 60 && !reviews.length; i++) {
      await wait(250);
      const root = getDocument();
      if (root) reviews = readReviews(root);
    }
    if (!reviews.length) return null;

    // La ventana carga más opiniones al bajar: se baja hasta cubrir 90 días.
    let complete = reviews.at(-1).days > 90;
    for (let page = 0; page < 8 && !complete && countRecent(reviews, 30) < 10; page++) {
      const root = getDocument();
      if (!root) return null;
      root.scrollingElement.scrollTo(0, root.scrollingElement.scrollHeight);
      const before = reviews.length;
      for (let i = 0; i < 16 && reviews.length === before; i++) {
        await wait(250);
        reviews = readReviews(root);
      }
      complete = reviews.length === before || reviews.at(-1).days > 90;
    }
    getDocument()?.scrollingElement.scrollTo(0, 0);
    return { reviews, complete };
  }

  function rateDemand({ reviews, complete }) {
    const local = reviews.filter(review => review.local);
    const last30 = countRecent(reviews, 30);
    const last90 = countRecent(reviews, 90);
    if (last30 >= 10) return 'Alta';
    if (!complete || local.length < 5) return null;
    return last90 >= 3 ? 'Media' : 'Baja';
  }

  function renderDemand({ position, sample, canSort, failed }) {
    const level = position ? 'Alta' : sample && rateDemand(sample);
    const reasons = [];
    if (position) reasons.push(`Mercado Libre la marca como más vendida: ${position}.`);
    if (sample) {
      const local = sample.reviews.filter(review => review.local);
      const prefix = sample.complete ? '' : 'al menos ';
      if (local.length) {
        reasons.push(`Opiniones: ${prefix}${countRecent(sample.reviews, 30)} en los últimos 30 días y ${prefix}${countRecent(sample.reviews, 90)} en los últimos 90. La más reciente: ${local[0].date.toLowerCase()}.`);
      }
      if (/\/p\//i.test(location.pathname)) reasons.push('Es una página de catálogo: las opiniones son del producto, no de un solo vendedor.');
      if (local.length < sample.reviews.length) reasons.push('Solo se cuentan las opiniones de Colombia.');
      if (!level) reasons.push(sample.complete ? 'Hay menos de 5 opiniones: no alcanza para clasificarla.' : 'No se pudieron revisar suficientes opiniones para clasificarla.');
    } else if (failed) {
      reasons.push('No se pudieron leer las opiniones. Inténtalo de nuevo.');
    } else if (canSort) {
      reasons.push('Pulsa el botón para revisar las fechas de las opiniones más recientes. Se abrirá la ventana de opiniones de Mercado Libre.');
    } else {
      reasons.push('Esta publicación no muestra opiniones con fecha.');
    }
    const title = level || (canSort && !sample ? 'Sin revisar' : 'Datos insuficientes');
    return `
      <div class="nima-demand-level" data-level="${normalize(level || '')}">${title}</div>
      ${reasons.map(reason => `<p class="nima-note">${escapeHTML(reason)}</p>`).join('')}
      ${sample ? '<p class="nima-note">Alta: 10 o más opiniones en 30 días. Media: 3 o más en 90 días. Baja: menos de 3. No todos los compradores opinan: es una señal, no el número de ventas ni de visitas.</p>' : ''}`;
  }

  async function loadDemand(panel) {
    const box = panel.querySelector('#nima-demand');
    // Las opiniones pueden aparecer un poco después que el resto de la página.
    for (let i = 0; i < 10 && panel.isConnected && !getSortButton() && !readReviews(document).length; i++) {
      box.innerHTML = '<p class="nima-note">Buscando opiniones…</p>';
      await wait(500);
    }
    const position = document.querySelector('.ui-pdp-header .best_seller_position')?.textContent.trim();
    const canSort = Boolean(getSortButton());
    const visible = readReviews(document).sort((a, b) => a.days - b.days);
    // Sin menú para ordenar, la página ya muestra todas las opiniones que hay.
    const sample = !canSort && visible.length ? { reviews: visible, complete: true } : null;

    const show = (state) => {
      box.innerHTML = renderDemand({ position, canSort, ...state });
      if (!canSort || state.sample) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'nima-back';
      button.textContent = 'Revisar demanda reciente';
      button.addEventListener('click', async () => {
        button.disabled = true;
        button.textContent = 'Revisando opiniones…';
        const result = await readRecentReviews().catch(() => null);
        if (panel.isConnected) show({ sample: result, failed: !result });
      });
      box.append(button);
    };
    show({ sample });
  }

  function renderProductPage() {
    const text = document.body.innerText || '';
    const title = getProductTitle();
    const sold = parseSales(text);
    const ageMonths = parseListingAgeMonths(text);
    const monthlyAverage = sold !== null && ageMonths !== null ? Math.round(sold / ageMonths) : null;
    const category = detectCategory(getBreadcrumbText());

    const metric = (label, value, note = '') => `
      <div class="nima-product-metric"><span>${label}</span><strong>${value}</strong>${note ? `<small>${note}</small>` : ''}</div>`;

    const content = `
      <div class="nima-heading"><strong>Análisis de publicación</strong><span class="nima-product-title">${escapeHTML(title)}</span></div>
      <section class="nima-section nima-visits">
        <div class="nima-section-title">Visitas mensuales</div>
        <div id="nima-visits"><p class="nima-note">Consultando… La primera consulta puede tardar cerca de un minuto.</p></div>
      </section>
      <section class="nima-section nima-visits">
        <div class="nima-section-title">Demanda reciente</div>
        <div id="nima-demand"></div>
      </section>
      <div class="nima-product-grid">
        ${metric('Unidades vendidas', sold === null ? 'No disponible' : formatNumber(sold), 'Total acumulado visible en la publicación')}
        ${metric('Promedio de unidades / mes', monthlyAverage === null ? 'No calculable' : formatNumber(monthlyAverage), ageMonths === null ? 'Falta la antigüedad de la publicación.' : `Calculado sobre ${ageMonths.toFixed(1)} meses activos`)}
      </div>
      ${renderCommission(category)}
      <p class="nima-note nima-warning">Las visitas mensuales vienen de la API de Mercado Libre. Los demás datos se leen de la página. El promedio mensual es una estimación del total vendido dividido por la antigüedad visible; no equivale a ventas reales de los últimos 30 días.</p>
      <button class="nima-back" id="nima-back-market" type="button">Volver al análisis del nicho</button>
    `;
    const panel = createPanel(content, 'product');
    panel.querySelector('#nima-back-market')?.addEventListener('click', () => history.back());
    loadVisits(panel);
    loadDemand(panel);
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }

  // Abrir las opiniones añade #reviews a la dirección: sigue siendo la misma publicación.
  const currentUrl = () => location.href.replace(/#reviews$/, '');

  let lastUrl = '';
  let lastMode = '';
  function refresh() {
    if (currentUrl() === lastUrl && document.getElementById(PANEL_ID)) return;
    const mode = isProductPage() ? 'product' : 'market';
    lastUrl = currentUrl();
    lastMode = mode;
    removePanel();
    if (mode === 'product') renderProductPage();
    else analyzeSearchPage();
  }

  const observer = new MutationObserver(() => {
    if (!document.getElementById(PANEL_ID)) refresh();
  });

  function init() {
    refresh();
    observer.observe(document.body, { childList: true, subtree: true });
    setInterval(() => {
      if (currentUrl() !== lastUrl) refresh();
    }, 700);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
