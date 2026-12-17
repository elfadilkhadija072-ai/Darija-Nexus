import json
import re
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from qdrant_client.models import FieldCondition, Filter, MatchValue
from sqlalchemy import func
from sqlalchemy.orm import Session

from src.auth.router import get_current_user
from src.config.settings import get_settings
from src.db.database import get_db
from src.db.models import Favorite, Feedback, Search, Ticket, User
from src.services.search_service import SearchService

BASE_DIR = Path(__file__).resolve().parents[2]
EXAMPLES_PATH = BASE_DIR / "data" / "examples.json"

router = APIRouter(prefix="/api", tags=["business"])


def split_solution_steps(solution: str) -> list[str]:
    """Split a numbered solution string into a list of steps."""
    if not solution:
        return []
    parts = re.split(r"(?=\b\d+\.\s+)", solution.strip())
    steps = [p.strip() for p in parts if p.strip()]
    return steps if len(steps) > 1 else [solution.strip()]


class FavoriteCreateRequest(BaseModel):
    problem_id: str = Field(..., min_length=1, max_length=120)


class FeedbackCreateRequest(BaseModel):
    search_id: int
    problem_id: str = Field(..., min_length=1, max_length=120)
    useful: bool


class SupportCreateRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    kind: Literal["help", "missing_problem"] = "help"


def _get_search_service_dep() -> SearchService:
    from src.api.main import get_search_service

    return get_search_service()


@router.get("/problems/{problem_id}")
def get_problem(
    problem_id: str,
    current_user: User = Depends(get_current_user),
    service: SearchService = Depends(_get_search_service_dep),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    points, _ = service.client.scroll(
        collection_name=service.collection_name,
        scroll_filter=Filter(
            must=[FieldCondition(key="problem_id", match=MatchValue(value=problem_id))]
        ),
        limit=1,
        with_payload=True,
        with_vectors=False,
    )
    if not points:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Problem not found.")
    payload = dict(points[0].payload or {})
    is_fav = (
        db.query(Favorite)
        .filter(Favorite.user_id == current_user.id, Favorite.problem_id == problem_id)
        .first()
        is not None
    )
    payload["problem_id"] = payload.get("problem_id", problem_id)
    payload["is_favorite"] = is_fav
    payload["steps"] = split_solution_steps(str(payload.get("solution", "")))
    return payload


@router.get("/problems/{problem_id}/similar")
def get_similar_problems(
    problem_id: str,
    limit: int = Query(default=4, ge=1, le=20),
    current_user: User = Depends(get_current_user),
    service: SearchService = Depends(_get_search_service_dep),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    points, _ = service.client.scroll(
        collection_name=service.collection_name,
        scroll_filter=Filter(
            must=[FieldCondition(key="problem_id", match=MatchValue(value=problem_id))]
        ),
        limit=1,
        with_payload=True,
        with_vectors=True,
    )
    if not points or points[0].vector is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Problem vector not found.")

    vector = points[0].vector
    if isinstance(vector, dict):
        vector = next(iter(vector.values()))

    response = service.client.query_points(
        collection_name=service.collection_name,
        query=vector,
        query_filter=Filter(
            must_not=[FieldCondition(key="problem_id", match=MatchValue(value=problem_id))]
        ),
        limit=limit,
        with_payload=True,
    )
    fav_ids = {
        f.problem_id
        for f in db.query(Favorite.problem_id).filter(Favorite.user_id == current_user.id).all()
    }
    items = []
    for pt in response.points:
        p = dict(pt.payload or {})
        pid = str(p.get("problem_id", pt.id))
        items.append(
            {
                "problem_id": pid,
                "score": round(float(pt.score), 4),
                "category": p.get("category", ""),
                "title": p.get("title", p.get("problem", "")),
                "problem": p.get("problem", ""),
                "solution": p.get("solution", ""),
                "steps": split_solution_steps(str(p.get("solution", ""))),
                "is_favorite": pid in fav_ids,
            }
        )
    return {"problem_id": problem_id, "similar": items}


@router.get("/examples")
def get_examples(db: Session = Depends(get_db)) -> dict[str, list[str]]:
    rows = (
        db.query(Search.query, func.count(Search.id).label("cnt"))
        .group_by(Search.query)
        .having(func.count(Search.id) >= 2)
        .order_by(func.count(Search.id).desc())
        .limit(6)
        .all()
    )
    if len(rows) >= 3:
        return {"examples": [r[0] for r in rows]}

    if EXAMPLES_PATH.exists():
        with EXAMPLES_PATH.open("r", encoding="utf-8") as f:
            return {"examples": json.load(f)}
    return {"examples": []}


@router.get("/favorites")
def list_favorites(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, list[dict[str, Any]]]:
    favs = (
        db.query(Favorite)
        .filter(Favorite.user_id == current_user.id)
        .order_by(Favorite.created_at.desc())
        .all()
    )
    return {
        "favorites": [
            {"problem_id": f.problem_id, "created_at": f.created_at.isoformat()}
            for f in favs
        ]
    }


@router.post("/favorites", status_code=status.HTTP_201_CREATED)
def add_favorite(
    payload: FavoriteCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    existing = (
        db.query(Favorite)
        .filter(Favorite.user_id == current_user.id, Favorite.problem_id == payload.problem_id)
        .first()
    )
    if existing is not None:
        return {"problem_id": existing.problem_id, "is_favorite": True}

    fav = Favorite(user_id=current_user.id, problem_id=payload.problem_id)
    db.add(fav)
    db.commit()
    return {"problem_id": fav.problem_id, "is_favorite": True}


@router.delete("/favorites/{problem_id}")
def remove_favorite(
    problem_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    fav = (
        db.query(Favorite)
        .filter(Favorite.user_id == current_user.id, Favorite.problem_id == problem_id)
        .first()
    )
    if fav is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Favorite not found.")
    db.delete(fav)
    db.commit()
    return {"problem_id": problem_id, "is_favorite": False}


@router.get("/history")
def get_history(
    limit: int = Query(default=50, ge=1, le=200),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, list[dict[str, Any]]]:
    rows = (
        db.query(Search)
        .filter(Search.user_id == current_user.id)
        .order_by(Search.created_at.desc())
        .limit(limit)
        .all()
    )
    return {
        "history": [
            {
                "id": r.id,
                "query": r.query,
                "query_clean": r.query_clean,
                "top_problem_id": r.top_problem_id,
                "top_score": r.top_score,
                "latency_ms": r.latency_ms,
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ]
    }


@router.delete("/history/{search_id}")
def delete_history_item(
    search_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    row = db.get(Search, search_id)
    if row is None or row.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="History item not found.")
    db.delete(row)
    db.commit()
    return {"message": "Deleted"}


@router.delete("/history")
def clear_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    db.query(Search).filter(Search.user_id == current_user.id).delete()
    db.commit()
    return {"message": "History cleared"}


@router.post("/feedback", status_code=status.HTTP_201_CREATED)
def submit_feedback(
    payload: FeedbackCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    search_row = db.get(Search, payload.search_id)
    if search_row is None or search_row.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only submit feedback for your own searches.",
        )
    fb = Feedback(
        user_id=current_user.id,
        search_id=payload.search_id,
        problem_id=payload.problem_id,
        useful=payload.useful,
    )
    db.add(fb)
    db.commit()
    db.refresh(fb)
    return {"id": fb.id, "search_id": fb.search_id, "problem_id": fb.problem_id, "useful": fb.useful}


@router.post("/support", status_code=status.HTTP_201_CREATED)
def create_support_ticket(
    payload: SupportCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    ticket = Ticket(
        user_id=current_user.id,
        message=payload.message.strip(),
        kind=payload.kind,
    )
    db.add(ticket)
    db.commit()
    db.refresh(ticket)
    return {"id": ticket.id, "kind": ticket.kind, "created_at": ticket.created_at.isoformat()}


def _compute_dashboard_stats(
    searches: list[Search],
    feedbacks: list[Feedback],
    score_threshold: float,
) -> dict[str, Any]:
    cutoff = datetime.now(timezone.utc) - timedelta(days=30)
    per_day: Counter[str] = Counter()
    latencies: list[float] = []
    low_conf = 0

    for s in searches:
        created = s.created_at
        if created.tzinfo is None:
            created = created.replace(tzinfo=timezone.utc)
        if created >= cutoff:
            per_day[created.strftime("%Y-%m-%d")] += 1
        if s.latency_ms is not None:
            latencies.append(s.latency_ms)
        if s.top_score is not None and s.top_score < score_threshold:
            low_conf += 1

    total_searches = len(searches)
    avg_latency = round(sum(latencies) / len(latencies), 2) if latencies else 0.0
    low_conf_share = round(low_conf / total_searches, 4) if total_searches else 0.0

    total_fb = len(feedbacks)
    useful_fb = sum(1 for f in feedbacks if f.useful)
    useful_share = round(useful_fb / total_fb, 4) if total_fb else 0.0

    return {
        "searches_per_day": [{"date": d, "count": c} for d, c in sorted(per_day.items())],
        "top_categories": [],
        "avg_latency_ms": avg_latency,
        "useful_feedback_share": useful_share,
        "low_confidence_share": low_conf_share,
    }


@router.get("/dashboard")
def get_dashboard(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    settings = get_settings()
    user_searches = db.query(Search).filter(Search.user_id == current_user.id).all()
    user_feedbacks = db.query(Feedback).filter(Feedback.user_id == current_user.id).all()
    all_searches = db.query(Search).all()
    all_feedbacks = db.query(Feedback).all()

    return {
        "user": _compute_dashboard_stats(user_searches, user_feedbacks, settings.SCORE_THRESHOLD),
        "global": _compute_dashboard_stats(all_searches, all_feedbacks, settings.SCORE_THRESHOLD),
    }
