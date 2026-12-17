from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request

from app.models import CompareRequest
from app.services.conflicts import detect_possible_conflicts
from app.routers.workspaces import require_workspace

router = APIRouter(prefix="/api/compare", tags=["compare"])


@router.post("")
def compare(
    request: Request,
    body: CompareRequest,
    workspace: dict = Depends(require_workspace),
) -> dict:
    try:
        conflicts = detect_possible_conflicts(
            request.app.state.settings, workspace["id"], body.document_ids
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Document not found") from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return {"conflicts": conflicts}
