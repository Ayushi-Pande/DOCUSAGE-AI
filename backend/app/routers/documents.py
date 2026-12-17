from __future__ import annotations

import logging
import re
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, Query, Request, UploadFile
from fastapi.responses import JSONResponse

from app.config import Settings
from app.database import connection
from app.services.documents import (
    create_document,
    document_source,
    get_document,
    list_documents,
    process_document,
    queue_reprocessing,
)
from app.services.generation import (
    OpenAICompatibleProvider,
    cited_claims,
    evidence_prompt,
    extractive_summary,
    generate_grounded_text,
)
from app.services.search import chunks_for_documents
from app.routers.workspaces import require_workspace

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/documents", tags=["documents"])
SAFE_FILENAME = re.compile(r"[^A-Za-z0-9._ -]")


def _settings(request: Request) -> Settings:
    return request.app.state.settings


def _public_document(row: dict) -> dict:
    return {
        "document_id": row["id"],
        "filename": row["filename"],
        "status": row["status"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
        "error": row["error"],
        "page_count": row["page_count"],
        "chunk_count": row["chunk_count"],
    }


@router.post("/upload", status_code=202)
async def upload_document(
    request: Request,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    workspace: dict = Depends(require_workspace),
) -> JSONResponse:
    settings = _settings(request)
    filename = Path(file.filename or "").name
    if not filename.lower().endswith(".pdf") or SAFE_FILENAME.search(filename):
        raise HTTPException(status_code=400, detail="A valid .pdf filename is required")
    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    document_id = None
    target_path = None
    total_bytes = 0
    header = b""
    try:
        document_id, target_path = create_document(
            settings, workspace["id"], filename
        )
        with target_path.open("wb") as target:
            while True:
                block = await file.read(1024 * 1024)
                if not block:
                    break
                total_bytes += len(block)
                if total_bytes > settings.max_upload_bytes:
                    raise HTTPException(status_code=413, detail="PDF exceeds upload size limit")
                if len(header) < 5:
                    header += block[: 5 - len(header)]
                target.write(block)
        if not header.startswith(b"%PDF-"):
            raise HTTPException(status_code=400, detail="Uploaded file is not a valid PDF")
        if total_bytes == 0:
            raise HTTPException(status_code=400, detail="Uploaded PDF is empty")
    except HTTPException:
        if target_path is not None:
            target_path.unlink(missing_ok=True)
        if document_id is not None:
            with connection(settings.database_path) as conn:
                conn.execute(
                    "DELETE FROM documents WHERE id = ? AND workspace_id = ?",
                    (document_id, workspace["id"]),
                )
        raise
    except OSError as exc:
        logger.exception("Could not store uploaded PDF")
        if target_path is not None:
            target_path.unlink(missing_ok=True)
        if document_id is not None:
            with connection(settings.database_path) as conn:
                conn.execute(
                    "DELETE FROM documents WHERE id = ? AND workspace_id = ?",
                    (document_id, workspace["id"]),
                )
        raise HTTPException(status_code=500, detail="Could not store uploaded PDF") from exc
    finally:
        await file.close()
    background_tasks.add_task(process_document, settings, document_id)
    return JSONResponse(
        status_code=202,
        content={"document_id": document_id, "filename": filename, "status": "queued"},
    )


@router.get("")
def documents(
    request: Request,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    workspace: dict = Depends(require_workspace),
) -> dict:
    return {
        "documents": [
            _public_document(row)
            for row in list_documents(
                _settings(request), workspace["id"], limit, offset
            )
        ]
    }


@router.get("/{document_id}/status")
def document_status(
    request: Request,
    document_id: str,
    workspace: dict = Depends(require_workspace),
) -> dict:
    row = get_document(_settings(request), workspace["id"], document_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Document not found")
    return {
        "document_id": row["id"],
        "filename": row["filename"],
        "status": row["status"],
        "error": row["error"],
        "page_count": row["page_count"],
        "chunk_count": row["chunk_count"],
    }


@router.post("/{document_id}/reprocess", status_code=202)
def reprocess_document(
    request: Request,
    background_tasks: BackgroundTasks,
    document_id: str,
    workspace: dict = Depends(require_workspace),
) -> dict:
    settings = _settings(request)
    if get_document(settings, workspace["id"], document_id) is None:
        raise HTTPException(status_code=404, detail="Document not found")
    if not (settings.upload_dir / f"{document_id}.pdf").is_file():
        raise HTTPException(
            status_code=409,
            detail="The uploaded PDF file is missing and cannot be reprocessed",
        )
    try:
        queued = queue_reprocessing(settings, workspace["id"], document_id)
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    if queued is None:
        raise HTTPException(status_code=404, detail="Document not found")
    background_tasks.add_task(process_document, settings, document_id)
    return {
        "document_id": queued["document_id"],
        "filename": queued["filename"],
        "status": "queued",
    }


@router.get("/{document_id}/summary")
async def document_summary(
    request: Request,
    document_id: str,
    workspace: dict = Depends(require_workspace),
) -> dict:
    settings = _settings(request)
    row = get_document(settings, workspace["id"], document_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Document not found")
    if row["status"] != "completed":
        raise HTTPException(status_code=409, detail=f"Document status is {row['status']}")
    chunks = chunks_for_documents(
        settings, workspace["id"], [document_id], per_document=100
    )
    if not chunks:
        raise HTTPException(status_code=409, detail="Document contains no extractable text")
    sources = [chunk["source"] for chunk in chunks]
    provider = OpenAICompatibleProvider(settings)
    generated = await generate_grounded_text(
        provider,
        "Summarize only the provided evidence. Return concise claims, one sentence "
        "per line. Every sentence must end with one or more valid source citations "
        "like [S1]. Do not add facts not present in the evidence.",
        "Summarize this document:\n\n" + evidence_prompt(sources),
        sources,
    )
    if generated is not None:
        answer, used_sources = generated
        claims = cited_claims(answer, used_sources)
        return {
            "document_id": document_id,
            "summary_type": "ai_generated",
            "claims": claims,
        }
    claims = extractive_summary(chunks)
    if not claims:
        raise HTTPException(status_code=409, detail="Document contains no summarizable text")
    return {
        "document_id": document_id,
        "summary_type": "extractive_fallback",
        "claims": claims,
    }
