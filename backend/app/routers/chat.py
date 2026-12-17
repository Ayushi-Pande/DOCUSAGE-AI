from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException, Request
from starlette.concurrency import run_in_threadpool

from app.models import AskRequest
from app.services.documents import document_source, get_pages_for_documents
from app.services.generation import (
    INSUFFICIENT_ANSWER,
    OpenAICompatibleProvider,
    evidence_prompt,
    extractive_answer,
    generate_grounded_text,
    section_for_question,
)
from app.services.search import search_chunks
from app.routers.workspaces import require_workspace

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/chat", tags=["chat"])


@router.post("/ask")
async def ask(
    request: Request,
    body: AskRequest,
    workspace: dict = Depends(require_workspace),
) -> dict:
    settings = request.app.state.settings
    try:
        retrieved_chunks, _ = await run_in_threadpool(
            search_chunks,
            settings,
            workspace["id"],
            body.question,
            body.document_ids,
            body.top_k,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Document not found") from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    section_target = section_for_question(body.question)
    fallback_result = None
    if section_target:
        selected_ids = body.document_ids or list(
            dict.fromkeys(chunk["document_id"] for chunk in retrieved_chunks)
        )
        try:
            pages = await run_in_threadpool(
                get_pages_for_documents,
                settings,
                workspace["id"],
                selected_ids,
            )
        except KeyError as exc:
            raise HTTPException(status_code=404, detail="Document not found") from exc
        except RuntimeError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc
        chunks = [
            {
                "document_id": page["document_id"],
                "page_number": page["page_number"],
                "text": page["text"],
                "source": document_source(
                    page["document_id"],
                    page["filename"],
                    page["page_number"],
                    page["text"],
                ),
            }
            for page in pages
        ]
        fallback_result = extractive_answer(body.question, chunks)
        if not fallback_result[1]:
            return {
                "answer": fallback_result[0],
                "answer_type": "insufficient_evidence",
                "sources": [],
            }
        sources = fallback_result[1]
    else:
        chunks = retrieved_chunks
        if not chunks:
            logger.debug("Chat returned insufficient evidence: retrieval returned no chunks")
            return {
                "answer": INSUFFICIENT_ANSWER,
                "answer_type": "insufficient_evidence",
                "sources": [],
            }
        sources = [chunk["source"] for chunk in chunks]
    logger.debug(
        "Chat evidence retrieval: document_filter=%s search_chunk_count=%d "
        "section_page_count=%d citation_sources=%s",
        body.document_ids,
        len(retrieved_chunks),
        len(chunks) if section_target else 0,
        [(source["document_id"], source["page"]) for source in sources],
    )
    generated = await generate_grounded_text(
        OpenAICompatibleProvider(settings),
        "Answer only from the provided evidence. If it does not answer the question, "
        "say that evidence is insufficient. Write one sentence per line and cite each "
        "sentence with valid sources such as [S1]. Never invent a source or page.",
        f"Question: {body.question}\n\nEvidence:\n{evidence_prompt(sources)}",
        sources,
    )
    if generated is not None:
        answer, used_sources = generated
        logger.debug(
            "Chat answer generated with evidence: sources=%d", len(used_sources)
        )
        return {"answer": answer, "answer_type": "ai_generated", "sources": used_sources}
    if fallback_result is None:
        fallback_result = extractive_answer(body.question, chunks)
    answer, used_sources = fallback_result
    answer_type = "extractive_fallback" if used_sources else "insufficient_evidence"
    logger.debug(
        "Chat fallback result: answer_type=%s source_count=%d", answer_type, len(used_sources)
    )
    return {"answer": answer, "answer_type": answer_type, "sources": used_sources}
