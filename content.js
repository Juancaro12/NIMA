(function () {
  // ==========================================
  // CONFIGURACIÓN DE COMISIONES
  // ==========================================

  const COMMISSION_RULES = [
    {
      keywords: ['ropa', 'bolsas', 'equipaje', 'calzado', 'relojes', 'joyas', 'moda', 'carteras', 'morrales'],
      name: 'Ropa, Bolsas y Calzado',
      clasica: 16.5,
      premium: 20.0
    },
    {
      keywords: ['computacion', 'celulares', 'telefonia', 'camaras', 'consolas'],
      name: 'Tecnología y Celulares',
      clasica: 12.0,
      premium: 15.5
    },
    {
      keywords: ['electronica', 'audio', 'video', 'accesorios para vehiculos'],
      name: 'Electrónica y Vehículos',
      clasica: 14.0,
      premium: 17.5
    },
    {
      keywords: ['hogar', 'muebles', 'jardin', 'deportes', 'fitness', 'herramientas', 'construccion'],
      name: 'Hogar, Deportes y Herramientas',
      clasica: 14.5,
      premium: 18.0
    },
    {
      keywords: ['belleza', 'cuidado personal', 'salud', 'bebes', 'juguetes'],
      name: 'Belleza, Salud y Bebés',
      clasica: 15.0,
      premium: 18.5
    }
  ];

  // ==========================================
  // DETECTAR CATEGORÍA
  // ==========================================

  function detectCategory(breadcrumbText) {
    const clean = breadcrumbText
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    for (const rule of COMMISSION_RULES) {
      if (rule.keywords.some((kw) => clean.includes(kw))) {
        return rule;
      }
    }

    return {
      name: 'Categoría General',
      clasica: 15.0,
      premium: 18.5
    };
  }

  // ==========================================
  // PROCESAR VENTAS
  // ==========================================

  function parseSales(text) {
    if (!text) return 0;

    const clean = text
      .toLowerCase()
      .replace(/\./g, '')
      .replace(/,/g, '');

    const match = clean.match(/(\d+)\s*(mil)?\s*vendid/);

    if (!match) return 0;

    let num = parseInt(match[1], 10);

    if (match[2] === 'mil') {
      num *= 1000;
    }

    return num;
  }

  // ==========================================
  // FORMATO DE MONEDA
  // ==========================================

  function formatCOP(value) {
    return '$' + Math.round(value).toLocaleString('es-CO');
  }

  function formatCompactSales(num) {
    if (num >= 1000) {
      return '+' + (num / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    }

    return '+' + num.toLocaleString('es-CO');
  }

  // ==========================================
  // EXPORTAR PRODUCTOS A CSV
  // ==========================================

  function exportToCSV(products) {
    let csv = '\uFEFFTitulo;Precio COP;Ventas Min;Facturacion Est COP;Full;Promocionado;Enlace\n';

    products.forEach((p) => {
      const cleanTitle = p.title
        .replace(/;/g, ',')
        .replace(/(\r\n|\n|\r)/gm, ' ');

      csv += `"${cleanTitle}";${p.price};${p.sales};${p.revenue};${p.isFull ? 'Si' : 'No'};${p.isAd ? 'Si' : 'No'};"${p.link}"\n`;
    });

    const blob = new Blob([csv], {
      type: 'text/csv;charset=utf-8;'
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');

    a.href = url;
    a.download = `estudio_mercadolibre_${new Date().toISOString().slice(0, 10)}.csv`;

    a.click();

    URL.revokeObjectURL(url);
  }

  // ==========================================
  // INSERTAR ETIQUETAS EN LAS TARJETAS
  // ==========================================

  function injectCardBadges() {
    const items = document.querySelectorAll(
      'ol.ui-search-layout > li.ui-search-layout__item'
    );

    items.forEach((item) => {
      const cardContainer =
        item.querySelector('.poly-card, .ui-search-result__wrapper') || item;

      if (cardContainer.querySelector('.ml-card-badge')) return;

      const priceEl = item.querySelector('.andes-money-amount__fraction');

      const price = priceEl
        ? parseInt(priceEl.innerText.replace(/\./g, '').trim(), 10)
        : 0;

      const textContent = item.innerText || '';

      const sales = parseSales(textContent);
      const isFull = textContent.toLowerCase().includes('full');
      const isAd = textContent.toLowerCase().includes('promocionado');

      const revenue = price * sales;

      const badge = document.createElement('div');

      badge.className = sales > 0
        ? 'ml-card-badge'
        : 'ml-card-badge no-sales';

      const pills = `
        <span>
          ${isFull ? '<span class="ml-tag-pill ml-tag-full">FULL</span>' : ''}
          ${isAd ? '<span class="ml-tag-pill ml-tag-ad">AD</span>' : ''}
        </span>
      `;

      if (sales > 0) {
        badge.innerHTML = `
          <div class="ml-badge-row">
            <span>Fact. mín: ${formatCOP(revenue)}</span>
            ${pills}
          </div>

          <div class="ml-badge-row" style="font-weight:normal; font-size:10.5px;">
            <span>Base: +${sales.toLocaleString('es-CO')} uds</span>
            <span>Precio: ${formatCOP(price)}</span>
          </div>
        `;
      } else {
        badge.innerHTML = `
          <div class="ml-badge-row">
            <span>Sin ventas visibles</span>
            ${pills}
          </div>
        `;
      }

      cardContainer.appendChild(badge);
    });
  }

  // ==========================================
  // ANALIZAR PÁGINA
  // ==========================================

  function analyzePage() {
    const items = document.querySelectorAll(
      'ol.ui-search-layout > li.ui-search-layout__item'
    );

    if (!items.length) return;

    injectCardBadges();

    const breadcrumbEl = document.querySelector('.andes-breadcrumb');

    const breadcrumbText = breadcrumbEl
      ? breadcrumbEl.innerText
      : document.title;

    const detectedCat = detectCategory(breadcrumbText);

    let prices = [];
    let totalSales = 0;
    let totalRevenue = 0;

    let wordCounts = {};
    let leaderWordCounts = {};

    let productsList = [];

    const stopWords = new Set([
      'de', 'para', 'con', 'en', 'el', 'la', 'los', 'las',
      'un', 'una', 'y', 'o', 'por', 'al', 'del', 'sin', 'x'
    ]);

    items.forEach((item, idx) => {
      const priceEl = item.querySelector(
        '.andes-money-amount__fraction'
      );

      let price = 0;

      if (priceEl) {
        price = parseInt(
          priceEl.innerText.replace(/\./g, '').trim(),
          10
        );

        if (!isNaN(price) && price > 0) {
          prices.push(price);
        }
      }

      const textContent = item.innerText || '';

      const sales = parseSales(textContent);
      const isFull = textContent.toLowerCase().includes('full');
      const isAd = textContent.toLowerCase().includes('promocionado');

      const revenue = price * sales;

      totalSales += sales;

      if (revenue > 0) {
        totalRevenue += revenue;
      }

      const titleEl = item.querySelector(
        'h2, .poly-component__title'
      );

      const linkEl = item.querySelector('a');

      const title = titleEl
        ? titleEl.innerText.trim()
        : `Producto ${idx + 1}`;

      const link = linkEl ? linkEl.href : '';

      productsList.push({
        title,
        price,
        sales,
        revenue,
        isFull,
        isAd,
        link
      });

      // Procesar palabras de los títulos
      if (titleEl) {
        const words = title
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9\s]/g, '')
          .split(/\s+/);

        // Conteo general de toda la página
        words.forEach((w) => {
          if (w.length > 2 && !stopWords.has(w) && isNaN(w)) {
            wordCounts[w] = (wordCounts[w] || 0) + 1;
          }
        });

        // Conteo ponderado por ventas
        if (sales > 0) {
          const uniqueWords = new Set(words);

          uniqueWords.forEach((w) => {
            if (w.length > 2 && !stopWords.has(w) && isNaN(w)) {
              if (!leaderWordCounts[w]) {
                leaderWordCounts[w] = {
                  pubs: 0,
                  totalSales: 0
                };
              }

              leaderWordCounts[w].pubs += 1;
              leaderWordCounts[w].totalSales += sales;
            }
          });
        }
      }
    });

    if (!prices.length) return;

    // ==========================================
    // CALCULAR ESTADÍSTICAS
    // ==========================================

    const avgPrice = Math.round(
      prices.reduce((a, b) => a + b, 0) / prices.length
    );

    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);

    const topKeywords = Object.entries(wordCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    const topLeaderKeywords = Object.entries(leaderWordCounts)
      .sort((a, b) => b[1].totalSales - a[1].totalSales)
      .slice(0, 6);

    // Mostrar panel
    renderPanel({
      count: prices.length,
      avgPrice,
      minPrice,
      maxPrice,
      totalSales,
      totalRevenue,
      topKeywords,
      topLeaderKeywords,
      detectedCat,
      productsList
    });
  }

  // ==========================================
  // CREAR PANEL DE ANÁLISIS
  // ==========================================

  function renderPanel(data) {
    const existing = document.getElementById('ml-nicho-panel');

    if (existing) {
      existing.remove();
    }

    const panel = document.createElement('div');

    panel.id = 'ml-nicho-panel';

    // Keywords principales
    const kwHtml = data.topKeywords
      .map(([word, count]) => {
        return `<span class="ml-kw-tag">${word} (${count})</span>`;
      })
      .join('');

    // Keywords de los líderes
    const leaderKwHtml = data.topLeaderKeywords.length
      ? data.topLeaderKeywords
          .map(([word, stats]) => {
            return `<span class="ml-kw-tag leader">${word} (${formatCompactSales(stats.totalSales)} vts)</span>`;
          })
          .join('')
      : '<span style="font-size:11px; color:#666;">Sin datos de ventas visibles en esta página.</span>';

    // ==========================================
    // CONTENIDO HTML DEL PANEL
    // ==========================================

    panel.innerHTML = `
      <div id="ml-nicho-header">
        <span>Nicho ML (${data.count} pubs)</span>
        <span id="ml-nicho-toggle">_</span>
      </div>

      <div id="ml-nicho-body">

        <span class="ml-cat-badge">
          ${data.detectedCat.name}
        </span>

        <div class="ml-stat-row">
          <span>Precio promedio:</span>
          <span class="ml-stat-val">
            ${formatCOP(data.avgPrice)}
          </span>
        </div>

        <div class="ml-stat-row">
          <span>Rango precios:</span>
          <span>
            ${formatCOP(data.minPrice)} - ${formatCOP(data.maxPrice)}
          </span>
        </div>

        <div class="ml-stat-row">
          <span>Ventas mín. vistas:</span>
          <span class="ml-stat-val">
            +${data.totalSales.toLocaleString('es-CO')} uds
          </span>
        </div>

        <div class="ml-stat-row">
          <span>Facturación mín.:</span>
          <span class="ml-stat-val">
            ${formatCOP(data.totalRevenue)}
          </span>
        </div>

        <!-- CALCULADORA -->

        <div class="ml-calc-box">

          <div class="ml-section-header" id="ml-calc-toggle-btn">
            <span>Calculadora Ganancia Real (Colombia)</span>
            <span id="ml-calc-icon">▼</span>
          </div>

          <div id="ml-calc-content">

            <div class="ml-input-group">
              <label>Precio venta (COP):</label>
              <input
                type="number"
                id="ml-calc-sell"
                value="${data.avgPrice}"
                step="1000"
              >
            </div>

            <div class="ml-input-group">
              <label>Costo producto (COP):</label>
              <input
                type="number"
                id="ml-calc-cost"
                value="15000"
                step="500"
              >
            </div>

            <div class="ml-input-group">
              <label>Tipo de publicación:</label>

              <select id="ml-calc-type">
                <option value="${data.detectedCat.clasica}">
                  Clásica (${data.detectedCat.clasica}%)
                </option>

                <option value="${data.detectedCat.premium}">
                  Premium (${data.detectedCat.premium}%)
                </option>
              </select>
            </div>

            <div class="ml-stat-row">
              <span>Comisión ML + Cargo fijo:</span>
              <span class="ml-stat-val" id="ml-calc-fee">$0</span>
            </div>

            <div class="ml-stat-row">
              <span>Envío est. (si ≥ $60k):</span>
              <span class="ml-stat-val" id="ml-calc-ship">$0</span>
            </div>

            <div class="ml-stat-row">
              <span>Ganancia neta / ud:</span>
              <span class="ml-stat-val" id="ml-calc-profit">$0</span>
            </div>

          </div>
        </div>

        <!-- KEYWORDS PRINCIPALES -->

        <div class="ml-keywords-section">
          <div class="ml-section-header">
            Keywords principales:
          </div>

          <div class="ml-keywords-content">
            ${kwHtml}
          </div>
        </div>

        <!-- KEYWORDS DE LOS LÍDERES -->

        <div class="ml-keywords-section">

          <div class="ml-section-header" id="ml-leader-toggle-btn">
            <span>Keywords que tienen los líderes</span>
            <span id="ml-leader-icon">▼</span>
          </div>

          <div id="ml-leader-content">
            ${leaderKwHtml}
          </div>

        </div>

        <!-- EXPORTAR -->

        <button id="ml-export-csv" type="button">
          Exportar listado a Excel (CSV)
        </button>

      </div>
    `;

    document.body.appendChild(panel);

    // ==========================================
    // ACTUALIZAR CALCULADORA
    // ==========================================

    function updateCalc() {
      const sell = parseFloat(
        document.getElementById('ml-calc-sell').value
      ) || 0;

      const cost = parseFloat(
        document.getElementById('ml-calc-cost').value
      ) || 0;

      const pct = parseFloat(
        document.getElementById('ml-calc-type').value
      ) || 15;

      const commission = sell * (pct / 100);

      const fixedFee = sell > 0 && sell < 90000
        ? 2100
        : 0;

      const shipping = sell >= 60000
        ? 9500
        : 0;

      const totalFees = commission + fixedFee;

      const profit = sell - cost - totalFees - shipping;

      const margin = sell > 0
        ? ((profit / sell) * 100).toFixed(1)
        : 0;

      document.getElementById('ml-calc-fee').innerText =
        `-${formatCOP(totalFees)}`;

      document.getElementById('ml-calc-ship').innerText =
        shipping > 0
          ? `-${formatCOP(shipping)}`
          : '$0 (comprador)';

      const profitEl = document.getElementById('ml-calc-profit');

      profitEl.innerText = `${formatCOP(profit)} (${margin}%)`;

      profitEl.style.color = profit >= 0
        ? '#00a650'
        : '#e60023';
    }

    // Escuchar cambios en la calculadora
    ['ml-calc-sell', 'ml-calc-cost', 'ml-calc-type'].forEach((id) => {
      const element = document.getElementById(id);

      element.addEventListener('input', updateCalc);
      element.addEventListener('change', updateCalc);
    });

    updateCalc();

    // ==========================================
    // MOSTRAR / OCULTAR CALCULADORA
    // ==========================================

    document
      .getElementById('ml-calc-toggle-btn')
      .addEventListener('click', () => {
        const calcContent = document.getElementById('ml-calc-content');
        const calcIcon = document.getElementById('ml-calc-icon');

        const isHidden = calcContent.style.display === 'none';

        calcContent.style.display = isHidden ? 'block' : 'none';
        calcIcon.innerText = isHidden ? '▼' : '▶';
      });

    // ==========================================
    // MOSTRAR / OCULTAR KEYWORDS DE LÍDERES
    // ==========================================

    document
      .getElementById('ml-leader-toggle-btn')
      .addEventListener('click', () => {
        const leaderContent = document.getElementById('ml-leader-content');
        const leaderIcon = document.getElementById('ml-leader-icon');

        const isHidden = leaderContent.style.display === 'none';

        leaderContent.style.display = isHidden ? 'block' : 'none';
        leaderIcon.innerText = isHidden ? '▼' : '▶';
      });

    // ==========================================
    // EXPORTAR CSV
    // ==========================================

    document
      .getElementById('ml-export-csv')
      .addEventListener('click', () => {
        exportToCSV(data.productsList);
      });

    // ==========================================
    // MOSTRAR / OCULTAR PANEL PRINCIPAL
    // ==========================================

    document
      .getElementById('ml-nicho-header')
      .addEventListener('click', () => {
        const body = document.getElementById('ml-nicho-body');

        body.style.display = body.style.display === 'none'
          ? 'block'
          : 'none';
      });
  }

  // ==========================================
  // INICIAR ANÁLISIS
  // ==========================================

  setTimeout(() => {
    analyzePage();

    const observer = new MutationObserver(() => {
      injectCardBadges();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });

  }, 1500);

})();