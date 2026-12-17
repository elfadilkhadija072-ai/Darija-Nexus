# Project Progress

## Step 1 - Skeleton and Qdrant server
- Created the project directory structure (`data/`, `src/`, `scripts/`, `benchmarks/`, `tests/`, `notebooks/`, `docs/`).
- Added `requirements.txt`, `.env.example`, `.gitignore`, `docker-compose.yml`, and `README.md`.
- Implemented `src/config/settings.py` (pydantic-settings), `src/clients/qdrant.py` (`QdrantClient` factory), and `scripts/check_connection.py`.

## Step 2 - Data schemas, sample data, cleaner, split
- Added Pydantic models `KnowledgeEntry` and `UserQuery` in `src/schemas.py`.
- Created `data/raw/knowledge_base.sample.json` (10 French tech problems) and `data/raw/queries.sample.jsonl` (30 synthetic Darija/Arabic/mixed queries, `validated=false`).
- Implemented pure `clean_text()` in `src/preprocessing/cleaner.py` (lowercase, trim, collapse 3+ repeated letters, normalize whitespace, preserve Arabizi digits 3/7/9 and Arabic script).
- Implemented `scripts/split_dataset.py` to split by `problem_id` (70/15/15, fixed seed, human queries prioritized for `test`) into `data/processed/{train,val,test}.jsonl`.
- Added unit tests in `tests/test_cleaner.py` and `tests/test_split.py`.

## Step 3 - Clone and import the DODa repository
- Cloned `darija-open-dataset/dataset` (shallow) into `data/raw/doda` and documented its CC BY-NC 4.0 license and usage scope in `docs/DATA_SOURCES.md`.
- Implemented `src/ingestion/doda_loader.py` (`DodaEntry`, `load_doda`) handling all DODa CSV schemas (`darija/eng/darija_ar`, `n1..n6`, `imagenet_b_darija.csv`) with UTF-8 encoding.
- Added `scripts/analyze_doda.py`, `scripts/export_lexicon.py` (outputs `data/processed/doda_lexicon.json`), and `tests/test_doda_loader.py`.

## Step 4 - Embeddings and ingestion into Qdrant
- Implemented cached `Embedder` in `src/embeddings/embedder.py` (`normalize_embeddings=True`, `batch_size=64`, dynamic `vector_size`).
- Added `INGEST_BATCH_SIZE=128` to `src/config/settings.py`.
- Created `scripts/create_collection.py` (Cosine distance, keyword payload indexes on `category`, `script`, `type`, `--recreate` flag).
- Implemented idempotent batch upserter in `src/ingestion/indexer.py` using deterministic UUID5 point IDs (`problem_id + type + text`).
- Created `scripts/ingest_all.py` (knowledge base + train queries with `tqdm`, optional `--doda-distractors` into separate collection) and `scripts/show_point.py`.
- Added idempotency tests in `tests/test_indexer.py`.

## Fix to Step 1 - Python virtual environment (.venv)
- Created `.venv` at project root (already excluded by `.gitignore`) and installed all dependencies from `requirements.txt` inside `.venv`.
- Updated `README.md` with `pip freeze > requirements.lock.txt` alongside Windows and macOS/Linux activation commands.

## Step 5 - Search service and API
- Implemented `VectorSearcher` (`src/search/searcher.py`) using `client.query_points` with optional `category`/`script` filters.
- Implemented `SearchService` (`src/services/search_service.py`) measuring `embedding_ms` and `qdrant_ms` separately via `time.perf_counter`.
- Built FastAPI app (`src/api/main.py`) with CORS, input validation (422), consistent JSON error responses, and endpoints `/api/health`, `/api/categories`, `/api/stats`, `/api/search`, `/api/benchmarks`.
- Added CLI `scripts/search_cli.py`, API tests in `tests/test_api.py`, and endpoint documentation in `docs/API.md`.

## Step 6 - Evaluation, performance, fine-tuning
- Implemented `benchmarks/evaluate.py` comparing BM25, `paraphrase-multilingual-MiniLM-L12-v2`, and `intfloat/multilingual-e5-small` (with `query:`/`passage:` prefixes) on `test.jsonl` (Recall@1/5/10, MRR, nDCG@10, per-script breakdown) -> `benchmarks/results/quality.csv`.
- Implemented `benchmarks/perf.py` measuring indexing time, p50/p95 query latency, estimated vector RAM, and recall@5 difference with/without Qdrant `INT8` scalar quantization (`always_ram=True`) -> `benchmarks/results/perf.csv`.
- Implemented `scripts/finetune.py` using `MultipleNegativesRankingLoss` on `train.jsonl` pairs (`models/finetuned`, added `models/` to `.gitignore`), plus before/after evaluation on `test.jsonl`.
- Created `notebooks/results.ipynb` to plot `quality.csv` and `perf.csv`.

## Step 7 - React setup and design system
- Scaffolded `frontend/` with Vite + React + TypeScript + Tailwind CSS v4, `react-router-dom`, `lucide-react`, `recharts`, `framer-motion`, and self-hosted `@fontsource` weights (`Cormorant Garamond`, `DM Sans`, `Cairo`).
- Configured CSS variables and Tailwind theme tokens (`bg`, `surface`, `paper`, `line`, `ink`, `wine`, `cherry`, `cherry-text` for WCAG AA on `surface`, `blossom`), shutter-shadow stripes, and `prefers-reduced-motion`.
- Built base UI components (`Button`, `Card`, `Badge`, `ArchFrame`, `Input` with auto-RTL for Arabic, `Tabs`, `CherryBranch` SVG) and `/design` route.

## Step 8 - React pages connected to the real API
- Added typed `fetch` API client (`frontend/src/api/client.ts`) with 10s timeout and `AbortController` cancellation, plus FR/EN dictionary (`frontend/src/i18n.ts`) and shared `AppProvider` (`frontend/src/context/SearchContext.tsx`).
- Implemented `Navbar` (slim top bar, FR/EN toggle) and all 3 main pages: `SearchPage` (`ArchFrame`, examples, category/script filters, score bar, technical details expander, empty/skeleton/error/no-result states), `HowItWorksPage` (5 animated steps populated with last search, payload callout, 2D illustrative SVG), and `BenchmarksPage` (Recharts charts from `/api/benchmarks` and `/api/stats`).
