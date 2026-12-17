from __future__ import annotations

import re

from pydantic import BaseModel, Field, field_validator


class WorkspaceCreateRequest(BaseModel):
    full_name: str = Field(min_length=1, max_length=100)
    mobile_number: str = Field(min_length=6, max_length=20)

    @field_validator("full_name")
    @classmethod
    def name_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("full_name must not be blank")
        return value

    @field_validator("mobile_number")
    @classmethod
    def normalize_mobile_number(cls, value: str) -> str:
        value = value.strip()
        normalized = re.sub(r"[\s().-]", "", value)
        digits = re.sub(r"\D", "", normalized)
        if not 6 <= len(digits) <= 15 or re.fullmatch(r"\+?\d+", normalized) is None:
            raise ValueError("Enter a mobile number with 6 to 15 digits")
        return normalized


class AskRequest(BaseModel):
    question: str = Field(min_length=3, max_length=4000)
    document_ids: list[str] | None = None
    top_k: int = Field(default=5, ge=1, le=20)

    @field_validator("question")
    @classmethod
    def question_must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("question must not be blank")
        return value.strip()


class SearchRequest(BaseModel):
    query: str = Field(min_length=2, max_length=4000)
    document_ids: list[str] | None = None
    top_k: int = Field(default=10, ge=1, le=50)

    @field_validator("query")
    @classmethod
    def query_must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("query must not be blank")
        return value.strip()


class CompareRequest(BaseModel):
    document_ids: list[str] = Field(min_length=2, max_length=20)

    @field_validator("document_ids")
    @classmethod
    def ids_must_be_distinct(cls, value: list[str]) -> list[str]:
        unique_ids = list(dict.fromkeys(value))
        if len(unique_ids) < 2:
            raise ValueError("at least two distinct document_ids are required")
        return unique_ids
