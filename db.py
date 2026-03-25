"""
db.py — SQLite backend (drop-in replacement for JSON file storage)
Thread-safe, works locally and in production (Render, Railway, ecc.)
"""
import sqlite3, os, json

BASE    = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.environ.get('DB_PATH', os.path.join(BASE, 'data', 'cashflow.db'))

FIELDS = [
    'stato', 'presentazione', 'protocollo', 'cliente', 'modalita_pagamento',
    'num_distinta', 'conto_finanziario', 'fattura', 'data_fattura',
    'data_scadenza', 'valuta', 'importo', 'importo_eur', 'saldo_rata_eur',
]

# ── Connessione ────────────────────────────────────────────────────────────

def _conn():
    """Nuova connessione per ogni chiamata (thread-safe)."""
    conn = sqlite3.connect(DB_PATH, check_same_thread=False, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute('PRAGMA journal_mode=WAL')   # scritture concorrenti sicure
    return conn

# ── Inizializzazione ───────────────────────────────────────────────────────

def init():
    """Crea le tabelle e migra i dati JSON se necessario."""
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    with _conn() as c:
        for tbl in ('clienti', 'fornitori', 'clienti_initial', 'fornitori_initial'):
            c.execute(f'''
                CREATE TABLE IF NOT EXISTS {tbl} (
                    id    INTEGER PRIMARY KEY AUTOINCREMENT,
                    stato TEXT, presentazione REAL, protocollo TEXT,
                    cliente TEXT, modalita_pagamento TEXT, num_distinta REAL,
                    conto_finanziario TEXT, fattura TEXT, data_fattura TEXT,
                    data_scadenza TEXT, valuta TEXT, importo REAL,
                    importo_eur REAL, saldo_rata_eur REAL
                )''')
        _migrate_json(c)

def _migrate_json(conn):
    """Carica i dati da JSON la prima volta (migrazione one-shot)."""
    for tbl in ('clienti', 'fornitori'):
        count = conn.execute(f'SELECT COUNT(*) FROM {tbl}').fetchone()[0]
        if count > 0:
            continue
        json_path = os.path.join(BASE, 'data', f'{tbl}.json')
        if not os.path.exists(json_path):
            continue
        rows = json.loads(open(json_path).read())
        for row in rows:
            _ins(conn, tbl,           row)
            _ins(conn, f'{tbl}_initial', row)

def _ins(conn, tbl, data):
    cols = ', '.join(FIELDS)
    phs  = ', '.join('?' * len(FIELDS))
    vals = [data.get(k) for k in FIELDS]
    conn.execute(f'INSERT INTO {tbl} ({cols}) VALUES ({phs})', vals)

# ── CRUD ──────────────────────────────────────────────────────────────────

def load(tbl):
    with _conn() as c:
        return [dict(r) for r in c.execute(f'SELECT * FROM {tbl} ORDER BY id')]

def insert(tbl, data):
    cols = ', '.join(FIELDS)
    phs  = ', '.join('?' * len(FIELDS))
    vals = [data.get(k) for k in FIELDS]
    with _conn() as c:
        cur = c.execute(f'INSERT INTO {tbl} ({cols}) VALUES ({phs})', vals)
        return cur.lastrowid

def update(tbl, id_, data):
    set_clause = ', '.join(f'{k}=?' for k in FIELDS)
    vals = [data.get(k) for k in FIELDS] + [id_]
    with _conn() as c:
        c.execute(f'UPDATE {tbl} SET {set_clause} WHERE id=?', vals)

def delete(tbl, id_):
    with _conn() as c:
        c.execute(f'DELETE FROM {tbl} WHERE id=?', (id_,))

def reset(tbl):
    """Ripristina la tabella ai dati iniziali."""
    with _conn() as c:
        c.execute(f'DELETE FROM {tbl}')
        rows = c.execute(f'SELECT * FROM {tbl}_initial ORDER BY id').fetchall()
        for row in rows:
            vals = [row[k] if k in row.keys() else None for k in FIELDS]
            cols = ', '.join(FIELDS)
            phs  = ', '.join('?' * len(FIELDS))
            c.execute(f'INSERT INTO {tbl} ({cols}) VALUES ({phs})', vals)
