# 🚀 Mettere CashFlow Manager Online — Guida Completa

## Cosa serve
- Account **GitHub** gratuito → https://github.com
- Account **Render** gratuito → https://render.com
- 15 minuti di tempo

---

## STEP 1 — Pubblica il codice su GitHub

### 1a. Scarica GitHub Desktop (più semplice)
→ https://desktop.github.com

### 1b. Crea un repository privato
1. Apri GitHub Desktop → **File → New Repository**
2. Nome: `cashflow-manager`
3. Spunta **"Keep this code private"** ✅
4. Local path: scegli la cartella `Desktop/Programma`
5. Clicca **Create Repository**
6. Clicca **Publish repository** → **Private** → Pubblica

### 1c. In alternativa, da Terminale:
```bash
cd ~/Desktop/Programma
git init
git add .
git commit -m "Initial commit - CashFlow Manager"
# Crea repo su github.com, poi:
git remote add origin https://github.com/TUO-USERNAME/cashflow-manager.git
git push -u origin main
```

---

## STEP 2 — Deploy su Render (gratuito)

### 2a. Crea il Web Service
1. Vai su → https://render.com → **Sign Up** con il tuo account Google/GitHub
2. Click **New +** → **Web Service**
3. Seleziona **Connect a repository** → collega il tuo GitHub
4. Scegli il repo `cashflow-manager`
5. Clicca **Connect**

### 2b. Configura il servizio
Compila i campi così:

| Campo | Valore |
|-------|--------|
| **Name** | `cashflow-manager-mylime` |
| **Region** | Frankfurt (EU) |
| **Branch** | `main` |
| **Runtime** | `Python 3` |
| **Build Command** | `pip install -r requirements.txt` |
| **Start Command** | `gunicorn app:app --workers 2 --bind 0.0.0.0:$PORT` |
| **Plan** | **Free** |

### 2c. Aggiungi il Disco per i dati (IMPORTANTE)
1. Scorri fino a **"Disks"** → clicca **Add Disk**
2. Compila:
   - **Name**: `cashflow-data`
   - **Mount Path**: `/data`
   - **Size**: `1 GB`
3. Clicca **Add**

### 2d. Aggiungi le variabili d'ambiente
Nella sezione **"Environment Variables"** aggiungi:

| Key | Value |
|-----|-------|
| `SECRET_KEY` | *(genera una stringa casuale, es: `mylime-secret-2026-xyz`)* |
| `DB_PATH` | `/data/cashflow.db` |

### 2e. Deploy!
Clicca **Create Web Service** → Render avvierà il build (2-3 minuti).

Quando vedi `Your service is live 🎉` trovi il link tipo:
```
https://cashflow-manager-mylime.onrender.com
```

---

## STEP 3 — Primo accesso online

Apri il link e accedi con le credenziali iniziali:

| Campo | Valore |
|-------|--------|
| **Email** | `admin@mylime.it` |
| **Password** | `mylime2026` |

⚠️ **Cambia subito la password** dalla sezione **Gestione Team → Cambia Password**

---

## STEP 4 — Aggiungi il team

1. Vai su **Gestione Team** → **+ Nuovo Utente**
2. Inserisci nome, email e password per ogni membro del team
3. Condividi il link con il team → ognuno accede con le proprie credenziali

---

## Note importanti

### Piano Free di Render
- ✅ Sempre online (con disco)
- ✅ Dati persistenti sul disco `/data`
- ⚠️ Il server si "addormenta" dopo 15 minuti di inattività
- ⚠️ Al primo accesso del giorno impiega ~30 secondi a svegliarsi

### Per evitare lo "sleep" (opzionale, ~$7/mese)
Upgrade al piano **Starter** su Render → il server resta sempre attivo.

### Aggiornare l'app
Ogni volta che modifichi il codice:
```bash
git add .
git commit -m "Update"
git push
```
Render fa il deploy automatico in 2 minuti.

### Backup dei dati
Esporta sempre l'Excel prima di aggiornamenti importanti:
- Click **"Esporta Excel"** nell'app → salva il file su OneDrive

---

## Struttura dei file caricati

```
cashflow-manager/          ← tutto questo va su GitHub
├── app.py                 ← server Flask
├── db.py                  ← database SQLite
├── users.json             ← utenti del team
├── Procfile               ← istruzioni avvio per Render
├── render.yaml            ← config Render
├── requirements.txt       ← dipendenze Python
├── data/
│   ├── clienti.json       ← dati iniziali (sorgente migrazione)
│   ├── fornitori.json
│   └── initial/           ← backup per reset
├── templates/
│   ├── index.html
│   └── login.html
└── static/
    ├── css/style.css
    └── js/
        └── modules/       ← moduli JS
```

Il file `data/cashflow.db` (database SQLite) viene creato automaticamente
da Render sul disco persistente e NON viene caricato su GitHub (è nel .gitignore).
