/* ════════════════════════════════
   cashflow.js — Cash Flow Module
════════════════════════════════ */

const CashFlow = {
  _data: [],
  _cfChart: null,
  _nettoChart: null,
  _cumChart: null,
  _chartType: 'bar',

  async load() {
    this._data = await API.get('/api/cashflow');
    this._renderSummary();
    this._renderCharts();
    this._renderTable();
    this._bindTypeToggle();
  },

  _renderSummary() {
    const grid = document.getElementById('cf-summary');
    if (!this._data.length) { grid.innerHTML = '<p class="text-muted">Nessun dato</p>'; return; }

    grid.innerHTML = this._data.map(r => {
      const cls = r.netto >= 0 ? 'positive' : 'negative';
      return `<div class="cf-summary-card">
        <div class="cf-month">${r.label}</div>
        <div class="cf-inc">↑ ${fmtEur(r.incassi)}</div>
        <div class="cf-pag">↓ ${fmtEur(r.pagamenti)}</div>
        <div class="cf-net ${cls}">${r.netto >= 0 ? '+' : ''}${fmtEur(r.netto)}</div>
      </div>`;
    }).join('');
  },

  _renderCharts() {
    const labels    = this._data.map(r => r.label);
    const incassi   = this._data.map(r => r.incassi);
    const pagamenti = this._data.map(r => r.pagamenti);
    const netto     = this._data.map(r => r.netto);
    const cum       = this._data.map(r => r.cumulativo);

    // Main CF chart (bar/line toggle)
    destroyChart('chart-cf-bar');
    this._cfChart = new Chart(document.getElementById('chart-cf-bar'), {
      type: this._chartType,
      data: {
        labels,
        datasets: [
          {
            label: 'Incassi',
            data: incassi,
            backgroundColor: PALETTE.greenBg,
            borderColor: PALETTE.green,
            borderWidth: 2,
            borderRadius: this._chartType === 'bar' ? 5 : 0,
            tension: .4,
            fill: this._chartType === 'line',
          },
          {
            label: 'Pagamenti',
            data: pagamenti,
            backgroundColor: PALETTE.redBg,
            borderColor: PALETTE.red,
            borderWidth: 2,
            borderRadius: this._chartType === 'bar' ? 5 : 0,
            tension: .4,
            fill: this._chartType === 'line',
          },
        ]
      },
      options: {
        ...CHART_DEFAULTS,
        maintainAspectRatio: false,
        plugins: { ...CHART_DEFAULTS.plugins, datalabels: { display: false } },
      }
    });

    // Netto chart
    destroyChart('chart-cf-netto');
    const nettoColors = netto.map(v => v >= 0 ? PALETTE.green : PALETTE.red);
    this._nettoChart = new Chart(document.getElementById('chart-cf-netto'), {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Netto',
          data: netto,
          backgroundColor: nettoColors,
          borderRadius: 4,
        }]
      },
      options: {
        ...CHART_DEFAULTS,
        maintainAspectRatio: false,
        plugins: { ...CHART_DEFAULTS.plugins, datalabels: { display: false } },
      }
    });

    // Cumulative chart
    destroyChart('chart-cf-cum');
    this._cumChart = new Chart(document.getElementById('chart-cf-cum'), {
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
          pointRadius: 5,
          pointBackgroundColor: '#fff',
          pointBorderColor: PALETTE.blue,
          pointBorderWidth: 2,
        }]
      },
      options: {
        ...CHART_DEFAULTS,
        maintainAspectRatio: false,
        plugins: { ...CHART_DEFAULTS.plugins, datalabels: { display: false } },
      }
    });
  },

  _renderTable() {
    const tbody = document.getElementById('tbody-cashflow');
    let totInc = 0, totPag = 0, totNet = 0;

    tbody.innerHTML = this._data.map(r => {
      totInc += r.incassi;
      totPag += r.pagamenti;
      totNet += r.netto;
      const cls = r.netto >= 0 ? 'text-success' : 'text-danger';
      return `<tr>
        <td><strong>${r.label}</strong></td>
        <td class="amount-cell text-success">${fmtEur(r.incassi)}</td>
        <td class="amount-cell text-danger">${fmtEur(r.pagamenti)}</td>
        <td class="amount-cell ${cls} fw-bold">${r.netto >= 0 ? '+' : ''}${fmtEur(r.netto)}</td>
        <td class="amount-cell ${r.cumulativo >= 0 ? 'text-success' : 'text-danger'}">${fmtEur(r.cumulativo)}</td>
      </tr>`;
    }).join('');

    // Append totals row
    const totCls = totNet >= 0 ? 'text-success' : 'text-danger';
    tbody.innerHTML += `
      <tr style="background:#EFF6FF;font-weight:700;border-top:2px solid #BFDBFE">
        <td>TOTALE</td>
        <td class="amount-cell text-success">${fmtEur(totInc)}</td>
        <td class="amount-cell text-danger">${fmtEur(totPag)}</td>
        <td class="amount-cell ${totCls}">${totNet >= 0 ? '+' : ''}${fmtEur(totNet)}</td>
        <td class="amount-cell"></td>
      </tr>`;
  },

  _bindTypeToggle() {
    document.querySelectorAll('[data-chart]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-chart]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this._chartType = btn.dataset.chart;
        this._renderCharts();
      });
    });
  },
};
