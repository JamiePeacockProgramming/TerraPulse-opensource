# TerraPulse Open Research Workbench

A 100% open-source, zero-disk-footprint full-stack research workbench for climate, ecology, and socio-economic resilience — defaulting to **South Africa (all 9 provinces)** with full **Global Coordinates Mode** support.

## Architecture Highlights
- **Zero Local Disk Bloat:** No local databases, GeoTIFFs, or heavy disk caches. Verified institutional baselines are embedded in `backend/baseline_data.py` (<15 KB), paired with in-memory RAM state and browser `sessionStorage`.
- **Automatic Dataset Verification & 4.5s Fallback:** On startup and manual sync (`Verify & Update Data`), the backend runs non-blocking `asyncio` checks against **Open-Meteo**, **GBIF Occurrence API**, and **World Bank Open Data API** with a strict `4.5s` timeout (`httpx.AsyncClient`). Timeouts or offline conditions seamlessly preserve the cached/verified baseline.
- **Dual Scientific Engines (`backend/scientific_engine.py`):**
  1. **Observational Engine:** WMO 1991–2020 Z-scores, `scipy.stats.linregress` warming/drying slopes & p-values, and Shannon-Wiener biodiversity index ($H'$).
  2. **Mechanistic Biophysical & Infrastructure Simulator:** Tetens $VPD$, FAO-56 Penman-Monteith $ET_0$, and a 90-day Thornthwaite-Mather Soil & Reservoir Water Balance coupled with Non-Revenue Water (NRW) pipe loss and grid-pumping outage penalties.
- **Mitigation scenarios:** NRW leak repair (0–30%) and solar pump backup (0–100%) are applied directly to pipe-loss and outage penalties. Simulation controls can be shared in the URL or exported with the CSV/JSON research bundle.
- **Taxonomy:** GBIF kingdom facets are shown when live data is available; offline responses use a proportional estimate without writing cache files to disk.

## Quick Start (Local)

### 1. Backend (FastAPI)
```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 2. Frontend (React + Vite + Tailwind + Leaflet + Recharts)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser. Vite proxies `/api/*` requests directly to `http://localhost:8000`.

The map uses OpenStreetMap tiles and needs an internet connection to display its basemap.

## Container Deployment

Build and run the multi-stage frontend and FastAPI backend with Docker Compose:

```bash
docker compose up --build
```

Open `http://localhost:8080`. Nginx serves the compiled frontend and proxies `/api/` requests to the backend service. The stack uses no persistent volumes; application cache/state remains in memory.

## Tests

Run the backend regression suite from `backend/`:

```bash
pip install -r requirements-dev.txt
pytest
```

The frontend production bundle can be checked with `cd frontend && npm run build`.
