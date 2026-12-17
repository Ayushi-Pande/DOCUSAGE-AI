from __future__ import annotations

from fastapi import APIRouter, HTTPException, Request

from app.models import SearchRequest
from app.services.search import search_chunks

router = APIRouter(prefix="/api/search", tags=["search"])


@router.post("")
def search(request: Request, body: SearchRequest) -> dict:
    try:
        results, retrieval = search_chunks(
            request.app.state.settings,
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
