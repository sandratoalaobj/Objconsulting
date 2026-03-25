/* ════════════════════════════════
   fornitori.js — Fornitori Module
════════════════════════════════ */

const Fornitori = {
  _data: [],
  _dt: null,

  async load() {
    this._data = await API.get('/api/fornitori');
    this._populateFilters();
    this._renderTable();
    this._bindFilters();
  },

  _populateFilters() {
    const sel = document.getElementById('filter-fornitori-fornitore');
    const names = [...new Set(this._data.map(r => r.cliente).filter(Boolean))].sort();
    sel.innerHTML = '<option value="">Tutti i fornitori</option>' +
      names.map(n => `<option>${n}</option>`).join('');
  },

  _renderTable() {
    if (this._dt) { this._dt.destroy(); this._dt = null; }

    const tbody = document.getElementById('tbody-fornitori');
    tbody.innerHTML = this._filtered().map(r => this._row(r)).join('');
    this._updateTotals();

    this._dt = $('#tbl-fornitori').DataTable({
      paging: true,
      pageLength: 20,
      lengthMenu: [10, 20, 50, 100],
      ordering: true,
      searching: false,
      language: {
        info: 'Pagina _PAGE_ di _PAGES_ · _TOTAL_ righe',
        infoEmpty: 'Nessuna riga trovata',
        paginate: { previous: '‹', next: '›' },
        lengthMenu: 'Mostra _MENU_',
      },
      columnDefs: [
        { orderable: false, targets: -1 },
        { className: 'amount-cell', targets: [7, 8] },
      ],
    });
  },

  _row(r) {
    const scad = isScaduto(r.data_scadenza) && r.stato === 'Aperta';
    const imp  = r.importo_eur;
    const saldo = r.saldo_rata_eur;
    return `<tr class="${scad ? 'scaduto-row' : ''}" data-id="${r.id}">
      <td>${statoBadge(r.stato)}</td>
      <td><code class="text-muted" style="font-size:11px">${r.protocollo || '—'}</code></td>
      <td>${r.cliente || '—'}</td>
      <td><small>${r.modalita_pagamento || '—'}</small></td>
      <td><strong>${r.fattura || '—'}</strong></td>
      <td>${r.data_fattura || '—'}</td>
      <td>${scad ? `<span style="color:var(--color-red);font-weight:600">${r.data_scadenza}</span>` : (r.data_scadenza || '—')}</td>
      <td class="text-danger">${fmtEur(imp)}</td>
      <td class="text-danger">${fmtEur(saldo)}</td>
      <td>
        <button class="btn-icon btn-edit" onclick="Fornitori.edit(${r.id})" title="Modifica">✏️</button>
        <button class="btn-icon btn-delete" onclick="App.confirmDelete('fornitori', ${r.id}, '${(r.cliente || '').replace(/'/g, "\\'")}')" title="Elimina">🗑</button>
      </td>
    </tr>`;
  },

  _filtered() {
    const search   = (document.getElementById('filter-fornitori')?.value || '').toLowerCase();
    const stato    = document.getElementById('filter-fornitori-stato')?.value || '';
    const forn     = document.getElementById('filter-fornitori-fornitore')?.value || '';

    return this._data.filter(r => {
      if (stato && r.stato   !== stato) return false;
      if (forn  && r.cliente !== forn)  return false;
      if (search) {
        const hay = [r.cliente, r.fattura, r.protocollo, r.modalita_pagamento]
          .join(' ').toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });
  },

  _updateTotals() {
    const filtered = this._filtered();
    const totImp   = filtered.reduce((s, r) => s + (r.importo_eur || 0), 0);
    const totSaldo = filtered.reduce((s, r) => s + (r.saldo_rata_eur || 0), 0);
    document.getElementById('total-importo-fornitori').textContent = fmtEur(totImp);
    document.getElementById('total-saldo-fornitori').textContent   = fmtEur(totSaldo);
  },

  _bindFilters() {
    ['filter-fornitori', 'filter-fornitori-stato', 'filter-fornitori-fornitore'].forEach(id => {
      document.getElementById(id)?.addEventListener('input',  () => this._renderTable());
      document.getElementById(id)?.addEventListener('change', () => this._renderTable());
    });
  },

  edit(id) {
    const item = this._data.find(r => r.id === id);
    if (!item) return;
    App.openForm('fornitori', item);
  },

  async save(item) {
    if (item.id) {
      await API.put(`/api/fornitori/${item.id}`, item);
      toast('Registrazione aggiornata', 'success');
    } else {
      await API.post('/api/fornitori', item);
      toast('Nuova registrazione aggiunta', 'success');
    }
    await this.load();
  },

  async delete(id) {
    await API.delete(`/api/fornitori/${id}`);
    toast('Registrazione eliminata', 'success');
    await this.load();
  },
};
