from __future__ import annotations

from fastapi import APIRouter, HTTPException, Request

from app.models import CompareRequest
from app.services.conflicts import detect_possible_conflicts

router = APIRouter(prefix="/api/compare", tags=["compare"])


@router.post("")
def compare(request: Request, body: CompareRequest) -> dict:
    try:
        conflicts = detect_possible_conflicts(
            request.app.state.settings, body.document_ids
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Document not found") from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return {"conflicts": conflicts}
