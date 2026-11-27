# Dashboard Technical Setup (`dashboard/python/`)

## Arsitektur Internal
- **Backend Service:** `backend/main.py` (FastAPI, berjalan di `http://127.0.0.1:8000`) membaca dataset Parquet & JSON tervalidasi dari `../../dataset/`.
- **Frontend Application:** `frontend/` (Next.js App Router, TypeScript, Tailwind CSS, Recharts, berjalan di `http://127.0.0.1:3000`).

## Cara Menjalankan Secara Lokal
1. Jalankan backend:
   ```bash
   uvicorn main:app --host 127.0.0.1 --port 8000
   ```
   *(dari `dashboard/python/backend/`)*
2. Jalankan frontend:
   ```bash
   npm run build && npm run start
   ```
   *(dari `dashboard/python/frontend/`)*
