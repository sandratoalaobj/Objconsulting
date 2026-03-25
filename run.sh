#!/bin/bash
cd "$(dirname "$0")"

echo ""
echo "  ╔═══════════════════════════════════════╗"
echo "  ║   CashFlow Manager — MYLIME           ║"
echo "  ╚═══════════════════════════════════════╝"
echo ""

# Check Python
if ! command -v python3 &>/dev/null; then
  echo "  ❌  Python3 non trovato. Installalo prima di continuare."
  exit 1
fi

# Create venv if needed
if [ ! -d ".venv" ]; then
  echo "  📦  Creazione ambiente virtuale…"
  python3 -m venv .venv
fi

# Activate venv
source .venv/bin/activate

# Install dependencies
echo "  📥  Installazione dipendenze…"
pip install -q -r requirements.txt

echo ""
echo "  🚀  Server avviato su → http://127.0.0.1:8050"
echo "  💡  Premi Ctrl+C per fermare"
echo ""

# Open browser after a short delay
(sleep 1.5 && open "http://127.0.0.1:8050") &

python3 app.py
