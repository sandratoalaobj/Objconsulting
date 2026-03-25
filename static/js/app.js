/* ════════════════════════════════════════════════════════
   app.js — Main Application Controller
════════════════════════════════════════════════════════ */

const App = {
  _currentPage: 'dashboard',
  _deleteTarget: null,
  _currentUser: null,

  async init() {
    this._updateClock();
    setInterval(() => this._updateClock(), 1000);
    this._updateTopbarDate();

    // Carica info utente loggato
    await this._loadCurrentUser();

    this._bindNav();
    this._bindSidebarToggle();
    this._bindGlobalButtons();
    this._bindFormButtons();
    this._bindModalClose();

    await this.navigate('dashboard');
  },

  async _loadCurrentUser() {
    try {
      const user = await API.get('/api/me');
      this._currentUser = user;

      // Aggiorna sidebar
      const initials = (user.name || '?').split(' ').map(w => w[0]).join('').slice(0,2).toUpperCase();
      document.getElementById('user-avatar').textContent      = initials;
      document.getElementById('user-name-label').textContent  = user.name;
      document.getElementById('user-email-label').textContent = user.email;

      // Mostra menu team solo agli admin
      if (user.role === 'admin') {
        document.getElementById('nav-team-item').style.display = '';
      }

      // Logout button
      document.getElementById('btn-logout').addEventListener('click', () => this._logout());
    } catch {
      // Non autenticato → redirect a login
      window.location.href = '/login';
    }
  },

  async _logout() {
    await API.post('/api/logout', {});
    window.location.href = '/login';
  },

  // ── NAVIGATION ─────────────────────────────────────────

  async navigate(page) {
    // Deactivate all pages and nav links
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));

    // Activate target
    document.getElementById(`page-${page}`)?.classList.add('active');
    document.querySelector(`[data-page="${page}"]`)?.classList.add('active');

    // Update breadcrumb
    const names = {
      dashboard: 'Dashboard',
      clienti: 'Clienti — Incassi',
      fornitori: 'Fornitori — Pagamenti',
      cashflow: 'Cash Flow',
      reports: 'Report & Grafici',
    };
    document.getElementById('breadcrumb-text').textContent = names[page] || page;

    // Show/hide "Nuovo" button
    const newBtn = document.getElementById('btn-new-record');
    if (page === 'clienti') {
      newBtn.style.display = 'flex';
      newBtn.onclick = () => this.openForm('clienti');
    } else if (page === 'fornitori') {
      newBtn.style.display = 'flex';
      newBtn.onclick = () => this.openForm('fornitori');
    } else {
      newBtn.style.display = 'none';
    }

    this._currentPage = page;

    // Load page module
    try {
      switch (page) {
        case 'dashboard':  await Dashboard.load();  break;
        case 'clienti':    await Clienti.load();    break;
        case 'fornitori':  await Fornitori.load();  break;
        case 'cashflow':   await CashFlow.load();   break;
        case 'reports':    await Reports.load();    break;
      case 'team':       await Team.load();       break;
      }
    } catch (err) {
      console.error('Navigation error:', err);
      toast('Errore nel caricamento della pagina', 'error');
    }
  },

  _bindNav() {
    document.querySelectorAll('[data-page]').forEach(link => {
      link.addEventListener('click', e => {
        e.preventDefault();
        this.navigate(link.dataset.page);
      });
    });
  },

  _bindSidebarToggle() {
    document.getElementById('sidebar-toggle')?.addEventListener('click', () => {
      document.getElementById('sidebar').classList.toggle('open');
    });
  },

  // ── GLOBAL BUTTONS ─────────────────────────────────────

  _bindGlobalButtons() {
    document.getElementById('btn-export-global')
      ?.addEventListener('click', () => this.exportExcel());
    document.getElementById('btn-reset-global')
      ?.addEventListener('click', () => this.openModal('reset'));
    document.getElementById('btn-confirm-reset')
      ?.addEventListener('click', () => this.doReset());
  },

  exportExcel() {
    window.location.href = '/api/export/excel';
    toast('Download Excel avviato…', 'info');
  },

  async doReset() {
    try {
      const result = await API.post('/api/reset', {});
      this.closeModal('reset');
      toast(result.message || 'Dati ripristinati', 'success');
      await this.navigate(this._currentPage);
      // Refresh dashboard badges
      if (this._currentPage !== 'dashboard') {
        const stats = await API.get('/api/stats');
        document.getElementById('badge-clienti').textContent = stats.num_clienti;
        document.getElementById('badge-fornitori').textContent = stats.num_fornitori;
      }
    } catch (err) {
      toast('Errore durante il reset', 'error');
    }
  },

  // ── FORM MODAL ─────────────────────────────────────────

  openForm(type, item = null) {
    const form = document.getElementById('record-form');
    form.classList.remove('was-validated');

    document.getElementById('f-type').value = type;
    document.getElementById('modal-title').textContent =
      item ? `Modifica — ${item.fattura || 'Registrazione'}` : `Nuova Registrazione ${type === 'clienti' ? 'Cliente' : 'Fornitore'}`;

    // Fill or clear form fields
    const fields = {
      'f-id':            item?.id ?? '',
      'f-stato':         item?.stato ?? '',
      'f-protocollo':    item?.protocollo ?? '',
      'f-cliente':       item?.cliente ?? '',
      'f-modalita':      item?.modalita_pagamento ?? '',
      'f-conto':         item?.conto_finanziario ?? '',
      'f-fattura':       item?.fattura ?? '',
      'f-distinta':      item?.num_distinta ?? '',
      'f-data-fattura':  item?.data_fattura ?? '',
      'f-data-scadenza': item?.data_scadenza ?? '',
      'f-valuta':        item?.valuta ?? 'EUR',
      'f-importo':       item?.importo ?? '',
      'f-importo-eur':   item?.importo_eur ?? '',
      'f-saldo':         item?.saldo_rata_eur ?? '',
      'f-presentazione': item?.presentazione ?? '',
    };

    for (const [id, val] of Object.entries(fields)) {
      const el = document.getElementById(id);
      if (el) el.value = val ?? '';
    }

    // Auto-sync importo → importo_eur, saldo
    document.getElementById('f-importo').addEventListener('input', () => {
      const val = document.getElementById('f-importo').value;
      if (!document.getElementById('f-importo-eur').value) {
        document.getElementById('f-importo-eur').value = val;
      }
      if (!document.getElementById('f-saldo').value) {
        document.getElementById('f-saldo').value = val;
      }
    }, { once: true });

    this.openModal('form');
  },

  _bindFormButtons() {
    document.getElementById('btn-save-form')?.addEventListener('click', () => this._saveForm());
    document.getElementById('btn-cancel-form')?.addEventListener('click', () => this.closeModal('form'));
  },

  async _saveForm() {
    const type = document.getElementById('f-type').value;
    const id   = document.getElementById('f-id').value;

    const item = {
      stato:              document.getElementById('f-stato').value,
      protocollo:         document.getElementById('f-protocollo').value || null,
      cliente:            document.getElementById('f-cliente').value,
      modalita_pagamento: document.getElementById('f-modalita').value || null,
      conto_finanziario:  document.getElementById('f-conto').value || null,
      fattura:            document.getElementById('f-fattura').value || null,
      num_distinta:       parseFloatOrNull(document.getElementById('f-distinta').value),
      data_fattura:       document.getElementById('f-data-fattura').value || null,
      data_scadenza:      document.getElementById('f-data-scadenza').value || null,
      valuta:             document.getElementById('f-valuta').value || 'EUR',
      importo:            parseFloatOrNull(document.getElementById('f-importo').value),
      importo_eur:        parseFloatOrNull(document.getElementById('f-importo-eur').value),
      saldo_rata_eur:     parseFloatOrNull(document.getElementById('f-saldo').value),
      presentazione:      parseFloatOrNull(document.getElementById('f-presentazione').value),
    };

    if (id) item.id = parseInt(id);

    // Validation
    if (!item.stato) { toast('Seleziona uno Stato', 'error'); return; }
    if (!item.cliente) { toast('Inserisci Cliente/Fornitore', 'error'); return; }

    try {
      if (type === 'clienti') {
        await Clienti.save(item);
      } else {
        await Fornitori.save(item);
      }
      this.closeModal('form');
      // Refresh dashboard badges
      const stats = await API.get('/api/stats');
      document.getElementById('badge-clienti').textContent = stats.num_clienti;
      document.getElementById('badge-fornitori').textContent = stats.num_fornitori;
    } catch (err) {
      toast('Errore nel salvataggio', 'error');
    }
  },

  // ── DELETE CONFIRM ─────────────────────────────────────

  confirmDelete(type, id, name) {
    this._deleteTarget = { type, id };
    document.getElementById('delete-item-info').textContent =
      `"${name}" — ID ${id}`;
    this.openModal('delete');

    const btn = document.getElementById('btn-confirm-delete');
    btn.onclick = () => this._doDelete();
  },

  async _doDelete() {
    if (!this._deleteTarget) return;
    const { type, id } = this._deleteTarget;
    try {
      if (type === 'clienti') await Clienti.delete(id);
      else await Fornitori.delete(id);
      this.closeModal('delete');
      // Refresh badges
      const stats = await API.get('/api/stats');
      document.getElementById('badge-clienti').textContent = stats.num_clienti;
      document.getElementById('badge-fornitori').textContent = stats.num_fornitori;
    } catch (err) {
      toast('Errore nell\'eliminazione', 'error');
    }
  },

  // ── MODAL HELPERS ──────────────────────────────────────

  openModal(name) {
    document.getElementById(`modal-${name}-overlay`)?.classList.add('open');
  },

  closeModal(name) {
    document.getElementById(`modal-${name}-overlay`)?.classList.remove('open');
  },

  _bindModalClose() {
    document.getElementById('modal-close-btn')?.addEventListener('click', () => this.closeModal('form'));

    // Close on overlay click
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', e => {
        if (e.target === overlay) {
          overlay.classList.remove('open');
        }
      });
    });

    // Close on ESC
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay.open').forEach(o => o.classList.remove('open'));
      }
    });
  },

  // ── CLOCK & DATE ───────────────────────────────────────

  _updateClock() {
    const now = new Date();
    const el  = document.getElementById('clock');
    if (el) el.textContent = now.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  },

  _updateTopbarDate() {
    const el = document.getElementById('topbar-date');
    if (el) {
      el.textContent = new Date().toLocaleDateString('it-IT', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
      });
    }
  },
};

// ── HELPER ─────────────────────────────────────────────

function parseFloatOrNull(s) {
  if (s === '' || s === null || s === undefined) return null;
  const n = parseFloat(s);
  return isNaN(n) ? null : n;
}


// ── BOOT ───────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => App.init());
