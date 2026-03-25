/* ════════════════════════════════
   reports.js — Reports & Charts
════════════════════════════════ */

const Reports = {
  _clienti: [],
  _fornitori: [],
  _activeTab: 'clienti-analysis',

  async load() {
    [this._clienti, this._fornitori] = await Promise.all([
      API.get('/api/clienti'),
      API.get('/api/fornitori'),
    ]);
    this._bindTabs();
    this._renderTab(this._activeTab);
  },

  _bindTabs() {
    document.querySelectorAll('.report-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.report-tab').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.report-panel').forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        const tab = btn.dataset.tab;
        document.getElementById(`tab-${tab}`)?.classList.add('active');
        this._activeTab = tab;
        this._renderTab(tab);
      });
    });
  },

  _renderTab(tab) {
    switch (tab) {
      case 'clienti-analysis':   this._clientiCharts();   break;
      case 'fornitori-analysis': this._fornitoriCharts();  break;
      case 'pagamenti-analysis': this._modPagCharts();     break;
      case 'stato-analysis':     this._statoCharts();      break;
      case 'timeline-analysis':  this._timelineChart();    break;
    }
  },

  // ── GROUP HELPERS ──────────────────────────────────────

  _groupBy(data, keyFn, valFn = r => Math.abs(r.saldo_rata_eur || 0)) {
    const map = {};
    data.forEach(r => {
      const k = keyFn(r);
      if (!k) return;
      map[k] = (map[k] || 0) + valFn(r);
    });
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);
  },

  _pieDefaults() {
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'right',
          labels: { font: { family: 'Inter', size: 11 }, boxWidth: 12, padding: 10 },
        },
        tooltip: {
          callbacks: {
            label(ctx) {
              const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
              const pct = total ? ((ctx.parsed / total) * 100).toFixed(1) : '0.0';
              return ` ${fmtEur(ctx.parsed)} (${pct}%)`;
            }
          },
          backgroundColor: '#1E293B',
          bodyFont: { family: 'Inter', size: 12 },
          padding: 10,
          cornerRadius: 8,
        },
        datalabels: { display: false },
      }
    };
  },

  _barDefaults(horizontal = false) {
    const opts = {
      ...CHART_DEFAULTS,
      maintainAspectRatio: false,
      indexAxis: horizontal ? 'y' : 'x',
      plugins: {
        ...CHART_DEFAULTS.plugins,
        datalabels: { display: false },
        legend: { display: false },
      },
    };
    if (horizontal) {
      opts.scales = {
        x: {
          grid: { color: '#F1F5F9' },
          ticks: { callback: v => fmtEur(v), font: { family: 'Inter', size: 11 }, color: '#64748B' },
        },
        y: {
          grid: { display: false },
          ticks: {
            font: { family: 'Inter', size: 11 }, color: '#64748B',
            callback(v) {
              const label = this.getLabelForValue(v);
              return label.length > 25 ? label.slice(0, 22) + '…' : label;
            }
          },
        }
      };
    }
    return opts;
  },

  // ── CHARTS ─────────────────────────────────────────────

  _clientiCharts() {
    const entries = this._groupBy(
      this._clienti,
      r => r.cliente,
      r => r.saldo_rata_eur || 0
    );
    const labels = entries.map(([k]) => k.replace(/^\d+ - /, ''));
    const values = entries.map(([, v]) => v);

    destroyChart('chart-r-clienti-bar');
    new Chart(document.getElementById('chart-r-clienti-bar'), {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          data: values,
          backgroundColor: PALETTE.multi.map(c => c + '99'),
          borderColor: PALETTE.multi,
          borderWidth: 2,
          borderRadius: 5,
        }]
      },
      options: this._barDefaults(true),
    });

    destroyChart('chart-r-clienti-pie');
    new Chart(document.getElementById('chart-r-clienti-pie'), {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{ data: values, backgroundColor: PALETTE.multi, borderWidth: 2 }]
      },
      options: this._pieDefaults(),
    });
  },

  _fornitoriCharts() {
    const entries = this._groupBy(
      this._fornitori,
      r => r.cliente,
      r => Math.abs(r.saldo_rata_eur || 0)
    );
    const labels = entries.map(([k]) => k.replace(/^\d+ - /, ''));
    const values = entries.map(([, v]) => v);

    destroyChart('chart-r-fornitori-bar');
    new Chart(document.getElementById('chart-r-fornitori-bar'), {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          data: values,
          backgroundColor: PALETTE.multi.map(c => c + '99'),
          borderColor: PALETTE.multi,
          borderWidth: 2,
          borderRadius: 5,
        }]
      },
      options: this._barDefaults(true),
    });

    destroyChart('chart-r-fornitori-pie');
    new Chart(document.getElementById('chart-r-fornitori-pie'), {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{ data: values, backgroundColor: PALETTE.multi, borderWidth: 2 }]
      },
      options: this._pieDefaults(),
    });
  },

  _modPagCharts() {
    const makeData = (data, valFn) => {
      const map = {};
      data.forEach(r => {
        const k = r.modalita_pagamento || 'N/D';
        map[k] = (map[k] || 0) + valFn(r);
      });
      return Object.entries(map).sort((a, b) => b[1] - a[1]);
    };

    const incEntries = makeData(this._clienti,  r => r.saldo_rata_eur || 0);
    const pagEntries = makeData(this._fornitori, r => Math.abs(r.saldo_rata_eur || 0));

    destroyChart('chart-r-modpag-inc');
    new Chart(document.getElementById('chart-r-modpag-inc'), {
      type: 'doughnut',
      data: {
        labels: incEntries.map(([k]) => k),
        datasets: [{
          data: incEntries.map(([, v]) => v),
          backgroundColor: PALETTE.multi,
          borderWidth: 2,
        }]
      },
      options: this._pieDefaults(),
    });

    destroyChart('chart-r-modpag-pag');
    new Chart(document.getElementById('chart-r-modpag-pag'), {
      type: 'doughnut',
      data: {
        labels: pagEntries.map(([k]) => k),
        datasets: [{
          data: pagEntries.map(([, v]) => v),
          backgroundColor: PALETTE.multi,
          borderWidth: 2,
        }]
      },
      options: this._pieDefaults(),
    });
  },

  _statoCharts() {
    const countByStato = data => {
      const map = {};
      data.forEach(r => { const k = r.stato || 'N/D'; map[k] = (map[k] || 0) + 1; });
      return map;
    };
    const cliMap = countByStato(this._clienti);
    const forMap = countByStato(this._fornitori);
    const statiColors = {
      'Aperta': PALETTE.green,
      'Pagata (parziale)': PALETTE.orange,
      'Pagata': PALETTE.blue,
    };

    const makePieData = map => ({
      labels: Object.keys(map),
      datasets: [{
        data: Object.values(map),
        backgroundColor: Object.keys(map).map(k => statiColors[k] || PALETTE.purple),
        borderWidth: 3,
        borderColor: '#fff',
      }]
    });

    destroyChart('chart-r-stato-cli');
    new Chart(document.getElementById('chart-r-stato-cli'), {
      type: 'pie',
      data: makePieData(cliMap),
      options: { ...this._pieDefaults(), plugins: { ...this._pieDefaults().plugins, tooltip: {
        callbacks: { label(ctx) { return ` ${ctx.label}: ${ctx.parsed} pratiche`; } },
        backgroundColor: '#1E293B',
        bodyFont: { family: 'Inter', size: 12 },
        padding: 10, cornerRadius: 8,
      }}}
    });

    destroyChart('chart-r-stato-for');
    new Chart(document.getElementById('chart-r-stato-for'), {
      type: 'pie',
      data: makePieData(forMap),
      options: { ...this._pieDefaults(), plugins: { ...this._pieDefaults().plugins, tooltip: {
        callbacks: { label(ctx) { return ` ${ctx.label}: ${ctx.parsed} pratiche`; } },
        backgroundColor: '#1E293B',
        bodyFont: { family: 'Inter', size: 12 },
        padding: 10, cornerRadius: 8,
      }}}
    });

    // Importo per stato
    const statiAll = ['Aperta', 'Pagata (parziale)', 'Pagata'];
    const incByStato = statiAll.map(s =>
      this._clienti.filter(r => r.stato === s).reduce((a, r) => a + (r.saldo_rata_eur || 0), 0)
    );
    const pagByStato = statiAll.map(s =>
      this._fornitori.filter(r => r.stato === s).reduce((a, r) => a + Math.abs(r.saldo_rata_eur || 0), 0)
    );

    destroyChart('chart-r-stato-imp');
    new Chart(document.getElementById('chart-r-stato-imp'), {
      type: 'bar',
      data: {
        labels: statiAll,
        datasets: [
          { label: 'Incassi', data: incByStato, backgroundColor: PALETTE.greenBg,
            borderColor: PALETTE.green, borderWidth: 2, borderRadius: 5 },
          { label: 'Pagamenti', data: pagByStato, backgroundColor: PALETTE.redBg,
            borderColor: PALETTE.red, borderWidth: 2, borderRadius: 5 },
        ]
      },
      options: { ...CHART_DEFAULTS, maintainAspectRatio: false,
        plugins: { ...CHART_DEFAULTS.plugins, datalabels: { display: false } } }
    });
  },

  _timelineChart() {
    const all = [
      ...this._clienti.map(r => ({ ...r, _tipo: 'incasso' })),
      ...this._fornitori.map(r => ({ ...r, _tipo: 'pagamento' })),
    ].filter(r => r.data_scadenza && r.stato === 'Aperta');

    // Group by month
    const monthly = {};
    all.forEach(r => {
      const parts = r.data_scadenza.split('/');
      if (parts.length !== 3) return;
      const key = `${parts[2]}-${parts[1].padStart(2,'0')}`;
      if (!monthly[key]) monthly[key] = { inc: 0, pag: 0, label: `${parts[1]}/${parts[2]}` };
      if (r._tipo === 'incasso')  monthly[key].inc += (r.saldo_rata_eur || 0);
      else monthly[key].pag += Math.abs(r.saldo_rata_eur || 0);
    });

    const sorted = Object.entries(monthly).sort(([a], [b]) => a.localeCompare(b));
    const labels  = sorted.map(([, v]) => v.label);
    const incData = sorted.map(([, v]) => v.inc);
    const pagData = sorted.map(([, v]) => v.pag);

    destroyChart('chart-r-timeline');
    new Chart(document.getElementById('chart-r-timeline'), {
      type: 'bar',
      data: {
        labels,
        datasets: [
          { label: 'Incassi attesi', data: incData,
            backgroundColor: PALETTE.greenBg, borderColor: PALETTE.green,
            borderWidth: 2, borderRadius: 5 },
          { label: 'Pagamenti attesi', data: pagData,
            backgroundColor: PALETTE.redBg, borderColor: PALETTE.red,
            borderWidth: 2, borderRadius: 5 },
        ]
      },
      options: {
        ...CHART_DEFAULTS,
        maintainAspectRatio: false,
        plugins: { ...CHART_DEFAULTS.plugins, datalabels: { display: false } },
      }
    });
  },
};
