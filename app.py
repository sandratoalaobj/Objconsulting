import os, json, io, hashlib
from functools import wraps
from datetime import datetime
from flask import (Flask, jsonify, request, render_template,
                   send_file, session, redirect, url_for)
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
import db as DB

app = Flask(__name__)
app.secret_key = os.environ.get('SECRET_KEY', os.urandom(24))

BASE       = os.path.dirname(__file__)
USERS_FILE = os.path.join(BASE, 'users.json')

# ── Inizializza il DB alla partenza ───────────────────────────────────────────
DB.init()


# ════════════════════════════════════════════════════════
#  AUTH
# ════════════════════════════════════════════════════════

def _hash(pwd): return hashlib.sha256(pwd.encode()).hexdigest()

def _load_users():
    with open(USERS_FILE, 'r', encoding='utf-8') as f:
        return json.load(f)

def login_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if 'user_email' not in session:
            if request.path.startswith('/api/'):
                return jsonify({'error': 'Non autenticato'}), 401
            return redirect(url_for('login_page'))
        return f(*args, **kwargs)
    return decorated

@app.route('/login')
def login_page():
    if 'user_email' in session:
        return redirect(url_for('index'))
    return render_template('login.html')

@app.route('/api/login', methods=['POST'])
def do_login():
    data  = request.json or {}
    email = data.get('email', '').strip().lower()
    pwd   = data.get('password', '')
    users = _load_users()
    for u in users:
        if u['email'].lower() == email and u['password'] == _hash(pwd):
            session['user_email'] = u['email']
            session['user_name']  = u['name']
            session['user_role']  = u.get('role', 'user')
            return jsonify({'success': True, 'name': u['name']})
    return jsonify({'error': 'Email o password errati'}), 401

@app.route('/api/logout', methods=['POST'])
def do_logout():
    session.clear()
    return jsonify({'success': True})

@app.route('/api/me')
@login_required
def me():
    return jsonify({
        'email': session['user_email'],
        'name':  session['user_name'],
        'role':  session.get('user_role', 'user'),
    })

# ── Gestione utenti (solo admin) ─────────────────────────────────────────────

@app.route('/api/users', methods=['GET'])
@login_required
def get_users():
    if session.get('user_role') != 'admin':
        return jsonify({'error': 'Non autorizzato'}), 403
    users = _load_users()
    return jsonify([{k: v for k, v in u.items() if k != 'password'} for u in users])

@app.route('/api/users', methods=['POST'])
@login_required
def add_user():
    if session.get('user_role') != 'admin':
        return jsonify({'error': 'Non autorizzato'}), 403
    data  = request.json
    users = _load_users()
    email = data.get('email', '').strip().lower()
    if any(u['email'].lower() == email for u in users):
        return jsonify({'error': 'Email già registrata'}), 400
    new_user = {
        'name':     data['name'],
        'email':    email,
        'password': _hash(data['password']),
        'role':     data.get('role', 'user'),
    }
    users.append(new_user)
    with open(USERS_FILE, 'w', encoding='utf-8') as f:
        json.dump(users, f, ensure_ascii=False, indent=2)
    return jsonify({'success': True, 'name': new_user['name']}), 201

@app.route('/api/users/<email>', methods=['DELETE'])
@login_required
def delete_user(email):
    if session.get('user_role') != 'admin':
        return jsonify({'error': 'Non autorizzato'}), 403
    users = [u for u in _load_users() if u['email'].lower() != email.lower()]
    with open(USERS_FILE, 'w', encoding='utf-8') as f:
        json.dump(users, f, ensure_ascii=False, indent=2)
    return jsonify({'success': True})

@app.route('/api/change-password', methods=['POST'])
@login_required
def change_password():
    data     = request.json
    old_pwd  = data.get('old_password', '')
    new_pwd  = data.get('new_password', '')
    if len(new_pwd) < 6:
        return jsonify({'error': 'La nuova password deve avere almeno 6 caratteri'}), 400
    users = _load_users()
    for u in users:
        if u['email'].lower() == session['user_email'].lower():
            if u['password'] != _hash(old_pwd):
                return jsonify({'error': 'Password attuale errata'}), 401
            u['password'] = _hash(new_pwd)
            break
    with open(USERS_FILE, 'w', encoding='utf-8') as f:
        json.dump(users, f, ensure_ascii=False, indent=2)
    return jsonify({'success': True})


# ════════════════════════════════════════════════════════
#  MAIN
# ════════════════════════════════════════════════════════

@app.route('/')
@login_required
def index():
    return render_template('index.html')


# ════════════════════════════════════════════════════════
#  CLIENTI
# ════════════════════════════════════════════════════════

@app.route('/api/clienti', methods=['GET'])
@login_required
def get_clienti():
    return jsonify(DB.load('clienti'))

@app.route('/api/clienti', methods=['POST'])
@login_required
def add_cliente():
    item = request.json
    item['id'] = DB.insert('clienti', item)
    return jsonify(item), 201

@app.route('/api/clienti/<int:item_id>', methods=['PUT'])
@login_required
def update_cliente(item_id):
    DB.update('clienti', item_id, request.json)
    return jsonify({'success': True})

@app.route('/api/clienti/<int:item_id>', methods=['DELETE'])
@login_required
def delete_cliente(item_id):
    DB.delete('clienti', item_id)
    return jsonify({'success': True})


# ════════════════════════════════════════════════════════
#  FORNITORI
# ════════════════════════════════════════════════════════

@app.route('/api/fornitori', methods=['GET'])
@login_required
def get_fornitori():
    return jsonify(DB.load('fornitori'))

@app.route('/api/fornitori', methods=['POST'])
@login_required
def add_fornitore():
    item = request.json
    item['id'] = DB.insert('fornitori', item)
    return jsonify(item), 201

@app.route('/api/fornitori/<int:item_id>', methods=['PUT'])
@login_required
def update_fornitore(item_id):
    DB.update('fornitori', item_id, request.json)
    return jsonify({'success': True})

@app.route('/api/fornitori/<int:item_id>', methods=['DELETE'])
@login_required
def delete_fornitore(item_id):
    DB.delete('fornitori', item_id)
    return jsonify({'success': True})


# ════════════════════════════════════════════════════════
#  STATS
# ════════════════════════════════════════════════════════

@app.route('/api/stats')
@login_required
def get_stats():
    clienti  = DB.load('clienti')
    fornitori = DB.load('fornitori')

    inc_ape = [x for x in clienti  if x.get('stato') == 'Aperta']
    pag_ape = [x for x in fornitori if x.get('stato') == 'Aperta']

    total_inc = sum(x.get('saldo_rata_eur') or 0 for x in inc_ape)
    total_pag = sum(abs(x.get('saldo_rata_eur') or 0) for x in pag_ape)

    today = datetime.today()
    def parse(s):
        try:   return datetime.strptime(s, '%d/%m/%Y')
        except: return None

    sc_inc = sum(1 for x in inc_ape if parse(x.get('data_scadenza','')) and parse(x.get('data_scadenza','')) < today)
    sc_pag = sum(1 for x in pag_ape if parse(x.get('data_scadenza','')) and parse(x.get('data_scadenza','')) < today)

    return jsonify({
        'total_incassi':        round(total_inc, 2),
        'total_pagamenti':      round(total_pag, 2),
        'saldo_netto':          round(total_inc - total_pag, 2),
        'num_clienti':          len(clienti),
        'num_fornitori':        len(fornitori),
        'num_clienti_aperti':   len(inc_ape),
        'num_fornitori_aperti': len(pag_ape),
        'scaduti_incassi':      sc_inc,
        'scaduti_pagamenti':    sc_pag,
    })


# ════════════════════════════════════════════════════════
#  CASH FLOW
# ════════════════════════════════════════════════════════

def _build_cashflow():
    monthly = {}
    for item in DB.load('clienti'):
        d = item.get('data_scadenza', '')
        if d:
            try:
                p = d.split('/')
                k = f"{p[2]}-{p[1].zfill(2)}"
                monthly.setdefault(k, {'incassi': 0, 'pagamenti': 0, 'label': f"{p[1]}/{p[2]}"})
                monthly[k]['incassi'] += item.get('saldo_rata_eur') or 0
            except: pass

    for item in DB.load('fornitori'):
        d = item.get('data_scadenza', '')
        if d:
            try:
                p = d.split('/')
                k = f"{p[2]}-{p[1].zfill(2)}"
                monthly.setdefault(k, {'incassi': 0, 'pagamenti': 0, 'label': f"{p[1]}/{p[2]}"})
                monthly[k]['pagamenti'] += abs(item.get('saldo_rata_eur') or 0)
            except: pass

    result, cum = [], 0
    for k in sorted(monthly):
        d = monthly[k]
        net = d['incassi'] - d['pagamenti']
        cum += net
        result.append({
            'month':      k,
            'label':      d['label'],
            'incassi':    round(d['incassi'], 2),
            'pagamenti':  round(d['pagamenti'], 2),
            'netto':      round(net, 2),
            'cumulativo': round(cum, 2),
        })
    return result

@app.route('/api/cashflow')
@login_required
def get_cashflow():
    return jsonify(_build_cashflow())


# ════════════════════════════════════════════════════════
#  EXPORT EXCEL
# ════════════════════════════════════════════════════════

@app.route('/api/export/excel')
@login_required
def export_excel():
    clienti  = DB.load('clienti')
    fornitori = DB.load('fornitori')
    cf       = _build_cashflow()

    wb  = Workbook()
    thin   = Side(style='thin', color='DDDDDD')
    border = Border(left=thin, right=thin, top=thin, bottom=thin)

    COLS = ['ID','Stato','Presentazione','Protocollo','Cliente/Fornitore',
            'Modalità Pagamento','N° Distinta','Conto Finanziario','Fattura',
            'Data Fattura','Data Scadenza','Valuta','Importo','Importo (EUR)','Saldo Rata (EUR)']

    def write_sheet(ws, data, color):
        fill = PatternFill('solid', start_color=color)
        hf   = Font(name='Arial', bold=True, color='FFFFFF', size=10)
        ws.append(COLS)
        for cell in ws[1]:
            cell.font      = hf
            cell.fill      = fill
            cell.alignment = Alignment(horizontal='center', vertical='center')
            cell.border    = border
        ws.row_dimensions[1].height = 28
        for i, item in enumerate(data):
            row = [item.get('id'), item.get('stato'), item.get('presentazione'),
                   item.get('protocollo'), item.get('cliente'), item.get('modalita_pagamento'),
                   item.get('num_distinta'), item.get('conto_finanziario'), item.get('fattura'),
                   item.get('data_fattura'), item.get('data_scadenza'), item.get('valuta'),
                   item.get('importo'), item.get('importo_eur'), item.get('saldo_rata_eur')]
            ws.append(row)
            alt = PatternFill('solid', start_color='F8F9FA') if i % 2 == 0 else None
            for cell in ws[i + 2]:
                cell.font      = Font(name='Arial', size=10)
                cell.alignment = Alignment(horizontal='left', vertical='center')
                cell.border    = border
                if alt: cell.fill = alt
            ws.row_dimensions[i + 2].height = 20
        for ci, col in enumerate(ws.columns, 1):
            w = max((len(str(c.value or '')) for c in col), default=8)
            ws.column_dimensions[get_column_letter(ci)].width = min(w + 4, 40)

    ws1 = wb.active;  ws1.title = 'Clienti (Incassi)';   ws1.freeze_panes = 'A2'
    write_sheet(ws1, clienti, '1E3A5F')

    ws2 = wb.create_sheet('Fornitori (Pagamenti)');       ws2.freeze_panes = 'A2'
    write_sheet(ws2, fornitori, '7B1818')

    ws3 = wb.create_sheet('Cash Flow');                   ws3.freeze_panes = 'A2'
    hf3  = Font(name='Arial', bold=True, color='FFFFFF', size=10)
    fill3 = PatternFill('solid', start_color='1A5276')
    ws3.append(['Mese','Incassi (€)','Pagamenti (€)','Netto (€)','Cumulativo (€)'])
    for cell in ws3[1]:
        cell.font = hf3; cell.fill = fill3
        cell.alignment = Alignment(horizontal='center', vertical='center')
        cell.border = border
    ws3.row_dimensions[1].height = 28
    for i, r in enumerate(cf):
        ws3.append([r['label'], r['incassi'], r['pagamenti'], r['netto'], r['cumulativo']])
        alt = PatternFill('solid', start_color='F8F9FA') if i % 2 == 0 else None
        for j, cell in enumerate(ws3[i + 2]):
            cell.font = Font(name='Arial', size=10, bold=(j==3),
                             color='1A5276' if j==3 and (r['netto'] or 0)>=0 else 'C0392B' if j==3 else '000000')
            cell.border = border
            cell.alignment = Alignment(horizontal='right' if j>0 else 'left', vertical='center')
            if alt: cell.fill = alt
            if j > 0: cell.number_format = '#,##0.00 €'
        ws3.row_dimensions[i + 2].height = 20
    for ci in range(1, 6):
        ws3.column_dimensions[get_column_letter(ci)].width = 20

    buf = io.BytesIO()
    wb.save(buf); buf.seek(0)
    fname = f"CashFlow_{datetime.today().strftime('%Y%m%d_%H%M%S')}.xlsx"
    return send_file(buf, as_attachment=True, download_name=fname,
                     mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')


# ════════════════════════════════════════════════════════
#  RESET
# ════════════════════════════════════════════════════════

@app.route('/api/reset', methods=['POST'])
@login_required
def reset_data():
    DB.reset('clienti')
    DB.reset('fornitori')
    return jsonify({'success': True, 'message': 'Dati ripristinati ai valori iniziali.'})


# ════════════════════════════════════════════════════════
#  AVVIO LOCALE
# ════════════════════════════════════════════════════════

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 8050))
    print(f'\n  🚀  CashFlow Manager avviato su http://127.0.0.1:{port}\n')
    app.run(debug=False, host='127.0.0.1', port=port, use_reloader=False)
