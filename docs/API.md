# Darija Tech Support — API Documentation

Base URL: `http://localhost:8000` (Swagger UI: `/docs`).

## `GET /api/health`
**Response (`200 OK`):**
```json
{
  "status": "ok"
}
```

## `GET /api/categories`
**Response (`200 OK`):**
```json
{
  "categories": ["account", "audio", "battery", "connectivity", "hardware", "mobile_apps", "network", "os", "performance", "storage"]
}
```

## `GET /api/stats`
**Response (`200 OK`):**
```json
{
  "points_count": 28,
  "collection": "support_tech",
  "model": "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2",
  "vector_size": 384
}
```

## `POST /api/search`
**Request:**
```json
{
  "query": "wifi tay9ta3 kol chwiya",
  "limit": 5,
  "category": "network",
  "script": null
}
```
Validation: `query` (1–500 chars, non-blank), `limit` (1–20).

**Response (`200 OK`):**
```json
{
  "query_clean": "wifi tay9ta3 kol chwiya",
  "embedding_ms": 14.25,
  "qdrant_ms": 3.10,
  "total_ms": 17.50,
  "embedding_preview": [-0.0341, 0.1249, -0.0581, -0.0007, 0.0299, 0.0112, -0.0445, 0.0813],
  "vector_size": 384,
  "filter_used": {"category": "network"},
  "results": [
    {
      "id": "1b1813c0-ffde-5764-bf2e-fed54109bab0",
      "score": 0.7812,
      "problem": "lwifi kayt9ta3 bzf o makaynch lconnexion",
      "solution": "Redémarrez le routeur pendant 30 secondes...",
      "category": "network",
      "script": "latin",
      "problem_id": "prob_wifi_01"
    }
  ]
}
```

**Validation Error (`422 Unprocessable Entity`):**
```json
{
  "error": {
    "code": 422,
    "message": "Validation error",
    "details": [...]
  }
}
```

## `GET /api/benchmarks`
Reads `benchmarks/results/*.csv` and returns `[]` if none exist.

**Response (`200 OK`):**
```json
[]
```
