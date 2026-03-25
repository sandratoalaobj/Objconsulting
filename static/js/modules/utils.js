/* ════════════════════════════════
   utils.js — Shared Utilities
════════════════════════════════ */

const API = {
  async get(url) {
    const r = await fetch(url);
    return r.json();
  },
  async post(url, data) {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return r.json();
  },
  async put(url, data) {
    const r = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return r.json();
  },
  async delete(url) {
    const r = await fetch(url, { method: 'DELETE' });
    return r.json();
  },
};


// ── Formatting ─────────────────────────────────────────

function fmt(n, decimals = 2) {
  if (n === null || n === undefined || n === '') return '—';
  return new Intl.NumberFormat('it-IT', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}

function fmtEur(n) {
  if (n === null || n === undefined) return '—';
  return new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
  }).format(n);
}

function amountCell(n, forceSign = false) {
  if (n === null || n === undefined) return '<span class="text-muted">—</span>';
  const cls = n >= 0 ? 'positive' : 'negative';
  const sign = forceSign && n > 0 ? '+' : '';
  return `<span class="amount ${cls}">${sign}${fmtEur(n)}</span>`;
}

function statoBadge(stato) {
  const map = {
    'Aperta':           'badge-aperta',
    'Pagata (parziale)':'badge-parziale',
    'Pagata':           'badge-pagata',
  };
  const cls = map[stato] || 'badge-parziale';
  return `<span class="badge-stato ${cls}">${stato || '—'}</span>`;
}

function parseDate(s) {
  if (!s) return null;
  const [d, m, y] = s.split('/');
  if (!d || !m || !y) return null;
  return new Date(+y, +m - 1, +d);
}

function isScaduto(dateStr) {
  const d = parseDate(dateStr);
  return d && d < new Date();
}

function formatDateDisplay(s) {
  if (!s) return '—';
  return s; // already DD/MM/YYYY
}

function toInputDate(s) {
  // "14/05/2025" → "2025-05-14"
  if (!s) return '';
  const [d, m, y] = s.split('/');
  return `${y}-${m.padStart(2,'0')}-${d.padStart(2,'0')}`;
}

function fromInputDate(s) {
  // "2025-05-14" → "14/05/2025"
  if (!s) return '';
  const [y, m, d] = s.split('-');
  return `${d.padStart(2,'0')}/${m.padStart(2,'0')}/${y}`;
}


// ── Toast Notifications ────────────────────────────────

function toast(msg, type = 'success') {
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span class="toast-icon">${icons[type] || 'ℹ️'}</span>
                  <span class="toast-msg">${msg}</span>`;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateX(100%)';
    setTimeout(() => el.remove(), 300);
  }, 3200);
}


// ── Chart color palettes ───────────────────────────────

const PALETTE = {
  green:    'rgba(5, 150, 105, 0.85)',
  greenBg:  'rgba(5, 150, 105, 0.15)',
  red:      'rgba(220, 38, 38, 0.85)',
  redBg:    'rgba(220, 38, 38, 0.15)',
  blue:     'rgba(29, 78, 216, 0.85)',
  blueBg:   'rgba(29, 78, 216, 0.15)',
  orange:   'rgba(217, 119, 6, 0.85)',
  purple:   'rgba(124, 58, 237, 0.85)',
  multi: [
    '#2563EB','#059669','#DC2626','#D97706','#7C3AED',
    '#0891B2','#DB2777','#65A30D','#EA580C','#0284C7',
    '#9333EA','#16A34A','#E11D48','#CA8A04','#1D4ED8',
  ],
};

const CHART_DEFAULTS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      labels: { font: { family: 'Inter', size: 12 }, boxWidth: 12, padding: 16 }
    },
    tooltip: {
      callbacks: {
        label(ctx) {
          const v = ctx.parsed.y ?? ctx.parsed;
          return ` ${fmtEur(typeof v === 'object' ? ctx.raw : v)}`;
        }
      },
      backgroundColor: '#1E293B',
      titleFont: { family: 'Inter', size: 13 },
      bodyFont:  { family: 'Inter', size: 12 },
      padding: 10,
      cornerRadius: 8,
    }
  },
  scales: {
    x: {
      grid: { color: '#F1F5F9' },
      ticks: { font: { family: 'Inter', size: 11 }, color: '#64748B' },
    },
    y: {
      grid: { color: '#F1F5F9' },
      ticks: {
        font: { family: 'Inter', size: 11 },
        color: '#64748B',
        callback: v => fmtEur(v),
      },
    }
  }
};

function destroyChart(id) {
  const existing = Chart.getChart(id);
  if (existing) existing.destroy();
}
