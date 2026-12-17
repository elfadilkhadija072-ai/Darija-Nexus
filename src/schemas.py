from typing import Literal
from pydantic import BaseModel, Field


class KnowledgeEntry(BaseModel):
    """Canonical tech-support problem and its French solution."""

    problem_id: str = Field(..., min_length=1)
    problem_fr: str = Field(..., min_length=1)
    solution: str = Field(..., min_length=1)
    category: str = Field(..., min_length=1)


class UserQuery(BaseModel):
    """User query in Moroccan Darija / code-switched text mapped to a problem."""

    id: str = Field(..., min_length=1)
    query: str = Field(..., min_length=1)
    script: Literal["latin", "arabic", "mixed"]
    language_mix: str = Field(..., min_length=1)
    problem_id: str = Field(..., min_length=1)
    source: Literal["synthetic", "human"]
    validated: bool = False
