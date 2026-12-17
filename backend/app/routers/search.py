from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request

from app.models import SearchRequest
from app.services.search import search_chunks
from app.routers.workspaces import require_workspace

router = APIRouter(prefix="/api/search", tags=["search"])


@router.post("")
def search(
    request: Request,
    body: SearchRequest,
    workspace: dict = Depends(require_workspace),
) -> dict:
    try:
        results, retrieval = search_chunks(
            request.app.state.settings,
            workspace["id"],
            body.query,
            body.document_ids,
            body.top_k,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Document not found") from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return {
        "query": body.query,
        "retrieval": retrieval,
        "results": [
            {"score": result["score"], "source": result["source"]}
            for result in results
        ],
    }
