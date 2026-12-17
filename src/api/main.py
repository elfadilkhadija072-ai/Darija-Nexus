import csv
import logging
from functools import lru_cache
from pathlib import Path
from typing import Any

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, field_validator

from sqlalchemy.orm import Session

from src.api.business_router import router as business_router, split_solution_steps
from src.auth.router import get_current_user, router as auth_router
from src.auth.security import validate_production_secret
from src.config.settings import get_settings
from src.db.database import get_db, init_db
from src.db.models import Favorite, Search, User
from src.services.search_service import (
    SearchService,
    SearchServiceResponse,
    build_default_search_service,
)

logger = logging.getLogger(__name__)
BASE_DIR = Path(__file__).resolve().parents[2]
BENCHMARKS_DIR = BASE_DIR / "benchmarks" / "results"


class HealthResponse(BaseModel):
    """Health check response."""

    status: str


class CategoriesResponse(BaseModel):
    """Available categories response."""

    categories: list[str]


class StatsResponse(BaseModel):
    """Collection and model statistics response."""

    points_count: int
    collection: str
    model: str
    vector_size: int


class SearchRequest(BaseModel):
    """Validated search request payload."""

    query: str = Field(..., min_length=1, max_length=500)
    limit: int = Field(default=5, ge=1, le=20)
    category: str | None = None
    script: str | None = None

    @field_validator("query")
    @classmethod
    def query_must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Query must not be empty or whitespace only.")
        return value


@lru_cache(maxsize=1)
def _cached_search_service() -> SearchService:
    return build_default_search_service()


def get_search_service() -> SearchService:
    """FastAPI dependency returning the SearchService instance."""
    return _cached_search_service()


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    validate_production_secret()
    init_db()
    settings = get_settings()
    origins = [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()]

    application = FastAPI(
        title="Darija Tech Support API",
        version="0.1.0",
        description="Semantic search API for Moroccan Darija tech support queries.",
    )
    application.include_router(auth_router)
    application.include_router(business_router)

    application.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @application.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content={
                "error": {
                    "code": 422,
                    "message": "Validation error",
                    "details": jsonable_encoder(exc.errors()),
                }
            },
        )

    @application.exception_handler(HTTPException)
    async def http_exception_handler(
        request: Request, exc: HTTPException
    ) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "error": {
                    "code": exc.status_code,
                    "message": str(exc.detail),
                    "details": None,
                }
            },
        )

    @application.exception_handler(Exception)
    async def unhandled_exception_handler(
        request: Request, exc: Exception
    ) -> JSONResponse:
        logger.exception("Unhandled API error: %s", exc)
        return JSONResponse(
            status_code=500,
            content={
                "error": {
                    "code": 500,
                    "message": "Internal server error",
                    "details": None,
                }
            },
        )

    @application.get("/api/health", response_model=HealthResponse)
    def health() -> HealthResponse:
        return HealthResponse(status="ok")

    @application.get("/api/categories", response_model=CategoriesResponse)
    def categories(
        service: SearchService = Depends(get_search_service),
    ) -> CategoriesResponse:
        return CategoriesResponse(categories=service.get_categories())

    @application.get("/api/stats")
    def stats(service: SearchService = Depends(get_search_service)) -> dict[str, Any]:
        base = service.get_stats()
        base["categories_count"] = len(service.get_categories())
        return base

    @application.post("/api/search")
    def search(
        payload: SearchRequest,
        current_user: User = Depends(get_current_user),
        service: SearchService = Depends(get_search_service),
        db: Session = Depends(get_db),
    ) -> dict[str, Any]:
        resp = service.search(
            query=payload.query,
            limit=payload.limit,
            category=payload.category,
            script=payload.script,
        )
        top_result = resp.results[0] if resp.results else None
        top_problem_id = top_result.id if top_result else None
        top_score = float(top_result.score) if top_result else None

        search_row = Search(
            user_id=current_user.id,
            query=payload.query,
            query_clean=resp.query_clean,
            top_problem_id=top_problem_id,
            top_score=top_score,
            latency_ms=resp.total_ms,
        )
        db.add(search_row)
        db.commit()
        db.refresh(search_row)

        fav_ids = {
            f.problem_id
            for f in db.query(Favorite.problem_id).filter(Favorite.user_id == current_user.id).all()
        }
        confidence = (
            "high"
            if top_score is not None and top_score >= settings.SCORE_THRESHOLD
            else "low"
        )
        enriched_results = []
        for r in resp.results:
            item = r.model_dump()
            pid = str(item.get("id", ""))
            item["problem_id"] = pid
            item["is_favorite"] = pid in fav_ids
            item["steps"] = split_solution_steps(str(item.get("solution", "")))
            enriched_results.append(item)

        data = resp.model_dump()
        data["search_id"] = search_row.id
        data["confidence"] = confidence
        data["results"] = enriched_results
        return data

    @application.get("/api/benchmarks")
    def benchmarks() -> list[dict[str, Any]]:
        if not BENCHMARKS_DIR.exists():
            return []
        records: list[dict[str, Any]] = []
        for csv_path in sorted(BENCHMARKS_DIR.glob("*.csv")):
            try:
                with csv_path.open("r", encoding="utf-8", newline="") as f:
                    reader = csv.DictReader(f)
                    for row in reader:
                        row_with_file = dict(row)
                        row_with_file["file"] = csv_path.name
                        records.append(row_with_file)
            except Exception as exc:
                logger.warning("Failed to read benchmark CSV %s: %s", csv_path, exc)
        return records

    return application


app = create_app()
