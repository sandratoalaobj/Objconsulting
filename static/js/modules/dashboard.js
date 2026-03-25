/* ════════════════════════════════
   dashboard.js
════════════════════════════════ */

const Dashboard = {
  _cfData: [],
  _clienti: [],
  _fornitori: [],
  _filter: 'all',

  async load() {
    const [stats, cf, clienti, fornitori] = await Promise.all([
      API.get('/api/stats'),
      API.get('/api/cashflow'),
      API.get('/api/clienti'),
      API.get('/api/fornitori'),
    ]);
    this._cfData = cf;
    this._clienti = clienti;
    this._fornitori = fornitori;

    this._renderKPIs(stats);
    this._renderCharts(cf);
    this._renderScadenze('all');
    this._bindFilters();
  },

  _renderKPIs(stats) {
    document.getElementById('kpi-incassi').textContent = fmtEur(stats.total_incassi);
    document.getElementById('kpi-incassi-n').textContent = `${stats.num_clienti_aperti} scadenze aperte`;
    document.getElementById('kpi-pagamenti').textContent = fmtEur(stats.total_pagamenti);
    document.getElementById('kpi-pagamenti-n').textContent = `${stats.num_fornitori_aperti} scadenze aperte`;
    document.getElementById('kpi-netto').textContent = fmtEur(stats.saldo_netto);
    document.getElementById('kpi-scaduti').textContent =
      `${stats.scaduti_incassi + stats.scaduti_pagamenti}`;
    document.getElementById('kpi-scaduti-sub').textContent =
      `${stats.scaduti_incassi} incassi + ${stats.scaduti_pagamenti} pagamenti`;

    const nettoCard = document.getElementById('kpi-netto-card');
    nettoCard.className = 'kpi-card ' + (stats.saldo_netto >= 0 ? 'kpi-green' : 'kpi-red');

    // Update sidebar badges
    document.getElementById('badge-clienti').textContent = stats.num_clienti;
    document.getElementById('badge-fornitori').textContent = stats.num_fornitori;
  },

  _renderCharts(cf) {
    if (!cf.length) return;
    const labels  = cf.map(r => r.label);
    const incassi = cf.map(r => r.incassi);
    const pagamenti = cf.map(r => r.pagamenti);
    const cum     = cf.map(r => r.cumulativo);

    // Bar chart
    destroyChart('chart-dashboard-cf');
    new Chart(document.getElementById('chart-dashboard-cf'), {
      type: 'bar',
      data: {
        labels,
        datasets: [
          { label: 'Incassi', data: incassi, backgroundColor: PALETTE.greenBg,
            borderColor: PALETTE.green, borderWidth: 2, borderRadius: 4 },
          { label: 'Pagamenti', data: pagamenti, backgroundColor: PALETTE.redBg,
            borderColor: PALETTE.red, borderWidth: 2, borderRadius: 4 },
        ]
      },
      options: {
        ...CHART_DEFAULTS,
        maintainAspectRatio: true,
        plugins: { ...CHART_DEFAULTS.plugins, datalabels: { display: false } },
      }
    });

    // Cumulative line
    destroyChart('chart-dashboard-cum');
    new Chart(document.getElementById('chart-dashboard-cum'), {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: 'Cumulativo',
          data: cum,
          borderColor: PALETTE.blue,
          backgroundColor: PALETTE.blueBg,
          fill: true,
          tension: .4,
          pointRadius: 4,
          pointBackgroundColor: PALETTE.blue,
        }]
      },
      options: {
        ...CHART_DEFAULTS,
        maintainAspectRatio: true,
        plugins: { ...CHART_DEFAULTS.plugins, datalabels: { display: false } },
      }
    });
  },

  _renderScadenze(filter) {
    const today = new Date();
    const futureMs = 60 * 24 * 60 * 60 * 1000; // 60 days

    let rows = [];

    if (filter !== 'pagamenti') {
      this._clienti.filter(x => x.stato === 'Aperta').forEach(x => {
        const d = parseDate(x.data_scadenza);
        if (d) rows.push({ ...x, _tipo: 'incasso', _date: d });
      });
    }
    if (filter !== 'incassi') {
      this._fornitori.filter(x => x.stato === 'Aperta').forEach(x => {
        const d = parseDate(x.data_scadenza);
        if (d) rows.push({ ...x, _tipo: 'pagamento', _date: d });
      });
    }

    rows.sort((a, b) => a._date - b._date);
    rows = rows.slice(0, 30);

    const tbody = document.getElementById('tbody-scadenze');
    tbody.innerHTML = rows.map(r => {
      const scad = r._date < today;
      const rowCls = scad ? 'scaduto-row' : '';
      const badge = r._tipo === 'incasso'
        ? '<span class="badge-tipo badge-incasso">↑ Incasso</span>'
        : '<span class="badge-tipo badge-pagamento">↓ Pagamento</span>';
      const amt = r._tipo === 'incasso' ? r.saldo_rata_eur : r.saldo_rata_eur;
      const amtHtml = amountCell(amt);
      const stato = scad && r.stato === 'Aperta'
        ? `<span class="badge-stato badge-scaduta">Scaduta</span>`
        : statoBadge(r.stato);
      return `
        <tr class="${rowCls}">
          <td>${badge}</td>
          <td>${r.cliente || '—'}</td>
          <td><code>${r.fattura || '—'}</code></td>
          <td>${r.data_scadenza || '—'}</td>
          <td class="amount-cell">${amtHtml}</td>
          <td>${stato}</td>
        </tr>`;
    }).join('') || '<tr><td colspan="6" class="text-center py-3 text-muted">Nessuna scadenza trovata</td></tr>';
  },

  _bindFilters() {
    document.querySelectorAll('[data-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-filter]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this._renderScadenze(btn.dataset.filter);
      });
    });
  },
};
