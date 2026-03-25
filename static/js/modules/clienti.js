/* ════════════════════════════════
   clienti.js — Clienti Module
════════════════════════════════ */

const Clienti = {
  _data: [],
  _dt: null,

  async load() {
    this._data = await API.get('/api/clienti');
    this._populateFilters();
    this._renderTable();
    this._bindFilters();
  },

  _populateFilters() {
    const sel = document.getElementById('filter-clienti-cliente');
    const names = [...new Set(this._data.map(r => r.cliente).filter(Boolean))].sort();
    sel.innerHTML = '<option value="">Tutti i clienti</option>' +
      names.map(n => `<option>${n}</option>`).join('');
  },

  _renderTable() {
    if (this._dt) { this._dt.destroy(); this._dt = null; }

    const tbody = document.getElementById('tbody-clienti');
    tbody.innerHTML = this._filtered().map(r => this._row(r)).join('');
    this._updateTotals();

    this._dt = $('#tbl-clienti').DataTable({
      paging: true,
      pageLength: 20,
      lengthMenu: [10, 20, 50, 100],
      ordering: true,
      searching: false, // custom search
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
    return `<tr class="${scad ? 'scaduto-row' : ''}" data-id="${r.id}">
      <td>${statoBadge(r.stato)}</td>
      <td><code class="text-muted" style="font-size:11px">${r.protocollo || '—'}</code></td>
      <td>${r.cliente || '—'}</td>
      <td><small>${r.modalita_pagamento || '—'}</small></td>
      <td><strong>${r.fattura || '—'}</strong></td>
      <td>${r.data_fattura || '—'}</td>
      <td>${scad ? `<span style="color:var(--color-red);font-weight:600">${r.data_scadenza}</span>` : (r.data_scadenza || '—')}</td>
      <td>${amountCell(r.importo_eur)}</td>
      <td>${amountCell(r.saldo_rata_eur)}</td>
      <td>
        <button class="btn-icon btn-edit" onclick="Clienti.edit(${r.id})" title="Modifica">✏️</button>
        <button class="btn-icon btn-delete" onclick="App.confirmDelete('clienti', ${r.id}, '${(r.cliente || '').replace(/'/g, "\\'")}')" title="Elimina">🗑</button>
      </td>
    </tr>`;
  },

  _filtered() {
    const search = (document.getElementById('filter-clienti')?.value || '').toLowerCase();
    const stato  = document.getElementById('filter-clienti-stato')?.value || '';
    const cliente = document.getElementById('filter-clienti-cliente')?.value || '';

    return this._data.filter(r => {
      if (stato   && r.stato   !== stato)   return false;
      if (cliente && r.cliente !== cliente) return false;
      if (search) {
        const haystack = [r.cliente, r.fattura, r.protocollo, r.modalita_pagamento]
          .join(' ').toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });
  },

  _updateTotals() {
    const filtered = this._filtered();
    const totImp  = filtered.reduce((s, r) => s + (r.importo_eur || 0), 0);
    const totSaldo = filtered.reduce((s, r) => s + (r.saldo_rata_eur || 0), 0);
    document.getElementById('total-importo-clienti').innerHTML = amountCell(totImp);
    document.getElementById('total-saldo-clienti').innerHTML   = amountCell(totSaldo);
  },

  _bindFilters() {
    ['filter-clienti', 'filter-clienti-stato', 'filter-clienti-cliente'].forEach(id => {
      document.getElementById(id)?.addEventListener('input', () => this._renderTable());
      document.getElementById(id)?.addEventListener('change', () => this._renderTable());
    });
  },

  edit(id) {
    const item = this._data.find(r => r.id === id);
    if (!item) return;
    App.openForm('clienti', item);
  },

  async save(item) {
    if (item.id) {
      await API.put(`/api/clienti/${item.id}`, item);
      toast('Registrazione aggiornata', 'success');
    } else {
      await API.post('/api/clienti', item);
      toast('Nuova registrazione aggiunta', 'success');
    }
    await this.load();
  },

  async delete(id) {
    await API.delete(`/api/clienti/${id}`);
    toast('Registrazione eliminata', 'success');
    await this.load();
  },
};
