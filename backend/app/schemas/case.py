from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


class CaseCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str | None = None
    priority: Literal["low", "medium", "high", "critical"] = "medium"

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("Title must be at least 3 characters")
        return cleaned


class CaseUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=200)
    description: str | None = None
    status: Literal["open", "in_progress", "closed", "archived"] | None = None
    priority: Literal["low", "medium", "high", "critical"] | None = None

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("Title must be at least 3 characters")
        return cleaned


class CaseMemberAdd(BaseModel):
    user_id: UUID
    permission: Literal["owner", "editor", "viewer"] = "editor"


class CaseMemberOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    permission: str
    name: str | None = None
    email: str | None = None


class CaseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    case_number: str
    title: str
    description: str | None
    status: str
    priority: str
    created_by: UUID
    created_at: datetime


class CaseDetailOut(CaseOut):
    members: list[CaseMemberOut] = []


class CaseListOut(BaseModel):
    items: list[CaseOut]
    total: int
    limit: int
    offset: int
