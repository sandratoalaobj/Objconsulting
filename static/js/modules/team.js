/* ════════════════════════════════
   team.js — Gestione Utenti
════════════════════════════════ */

const Team = {
  _users: [],

  async load() {
    try {
      this._users = await API.get('/api/users');
      this._render();
    } catch {
      toast('Accesso non autorizzato', 'error');
    }
  },

  _render() {
    const tbody = document.getElementById('tbody-team');
    tbody.innerHTML = this._users.map(u => `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:10px">
            <div style="width:32px;height:32px;border-radius:50%;background:var(--color-primary);
                        color:#fff;display:flex;align-items:center;justify-content:center;
                        font-size:13px;font-weight:700;flex-shrink:0">
              ${(u.name || '?').charAt(0).toUpperCase()}
            </div>
            <strong>${u.name}</strong>
          </div>
        </td>
        <td>${u.email}</td>
        <td>
          <span class="badge-stato ${u.role === 'admin' ? 'badge-parziale' : 'badge-aperta'}">
            ${u.role === 'admin' ? '⭐ Admin' : '👤 Utente'}
          </span>
        </td>
        <td>
          ${u.email !== App._currentUser?.email ? `
            <button class="btn-icon btn-delete"
                    onclick="Team.deleteUser('${u.email}', '${u.name}')"
                    title="Rimuovi utente">🗑</button>
          ` : '<span style="color:var(--text-muted);font-size:12px">Tu</span>'}
        </td>
      </tr>
    `).join('') || '<tr><td colspan="4" class="text-center py-3 text-muted">Nessun utente</td></tr>';
  },

  openAdd() {
    document.getElementById('nu-name').value     = '';
    document.getElementById('nu-email').value    = '';
    document.getElementById('nu-password').value = '';
    document.getElementById('nu-role').value     = 'user';
    App.openModal('adduser');
  },

  async saveUser() {
    const name  = document.getElementById('nu-name').value.trim();
    const email = document.getElementById('nu-email').value.trim();
    const pwd   = document.getElementById('nu-password').value;
    const role  = document.getElementById('nu-role').value;

    if (!name)  { toast('Inserisci il nome',   'error'); return; }
    if (!email) { toast('Inserisci la email',  'error'); return; }
    if (pwd.length < 6) { toast('Password troppo corta (min. 6 caratteri)', 'error'); return; }

    try {
      await API.post('/api/users', { name, email, password: pwd, role });
      toast(`Utente ${name} aggiunto`, 'success');
      App.closeModal('adduser');
      await this.load();
    } catch (e) {
      toast('Errore nella creazione utente', 'error');
    }
  },

  async deleteUser(email, name) {
    if (!confirm(`Rimuovere l'utente "${name}" (${email})?`)) return;
    try {
      await API.delete(`/api/users/${encodeURIComponent(email)}`);
      toast(`Utente ${name} rimosso`, 'success');
      await this.load();
    } catch {
      toast('Errore nella rimozione', 'error');
    }
  },

  async changePassword() {
    const oldPwd = document.getElementById('old-pwd').value;
    const newPwd = document.getElementById('new-pwd').value;
    const confPwd = document.getElementById('confirm-pwd').value;

    if (!oldPwd) { toast('Inserisci la password attuale', 'error'); return; }
    if (newPwd.length < 6) { toast('La nuova password deve avere almeno 6 caratteri', 'error'); return; }
    if (newPwd !== confPwd) { toast('Le password non coincidono', 'error'); return; }

    try {
      await API.post('/api/change-password', { old_password: oldPwd, new_password: newPwd });
      toast('Password aggiornata con successo', 'success');
      document.getElementById('old-pwd').value     = '';
      document.getElementById('new-pwd').value     = '';
      document.getElementById('confirm-pwd').value = '';
    } catch (e) {
      toast('Password attuale errata', 'error');
    }
  },
};
