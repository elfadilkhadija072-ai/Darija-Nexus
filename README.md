# Darija Tech Support

Semantic search engine for tech support problems written in Moroccan Darija (Latin script with digits 3/7/9, Arabic script, and French/English code-switching).

## Tech Stack
- **Python 3.11+**
- **Vector DB**: Qdrant (Docker, local)
- **Embeddings**: `sentence-transformers`
- **Backend**: FastAPI + Uvicorn
- **Frontend**: React + Vite + TypeScript

## Setup

### 1. Clone & Environment Variables

**Windows (PowerShell):**
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

**macOS / Linux:**
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

**Freeze exact dependency versions:**
```bash
pip freeze > requirements.lock.txt
```

### 2. Start Qdrant (Docker)
```bash
docker compose up -d
```

### 3. Verify Connection
```bash
python scripts/check_connection.py
```
