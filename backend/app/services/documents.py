from __future__ import annotations

import io
import json
import logging
import math
import re
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pymupdf
import pdfplumber

from app.config import Settings
from app.database import connection
from app.services.embeddings import encoder_for

logger = logging.getLogger(__name__)


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def create_document(
    settings: Settings, workspace_id: str, filename: str
) -> tuple[str, Path]:
    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    document_id = str(uuid.uuid4())
    target_path = settings.upload_dir / f"{document_id}.pdf"
    now = utc_now()
    with connection(settings.database_path) as conn:
        conn.execute(
            """
            INSERT INTO documents
                (id, workspace_id, filename, status, created_at, updated_at)
            VALUES (?, ?, ?, 'queued', ?, ?)
            """,
            (document_id, workspace_id, filename, now, now),
        )
    return document_id, target_path


def set_status(
    settings: Settings,
    document_id: str,
    status: str,
    error: str | None = None,
) -> None:
    with connection(settings.database_path) as conn:
        conn.execute(
            "UPDATE documents SET status = ?, error = ?, updated_at = ? WHERE id = ?",
            (status, error, utc_now(), document_id),
        )


def queue_reprocessing(
    settings: Settings, workspace_id: str, document_id: str
) -> dict[str, str] | None:
    with connection(settings.database_path) as conn:
        row = conn.execute(
            "SELECT id, filename, status FROM documents "
            "WHERE id = ? AND workspace_id = ?",
            (document_id, workspace_id),
        ).fetchone()
        if row is None:
            return None
        if row["status"] in {"queued", "processing"}:
            raise RuntimeError(f"Document is already {row['status']}")
        cursor = conn.execute(
            """
            UPDATE documents
            SET status = 'queued', error = NULL, updated_at = ?
            WHERE id = ? AND workspace_id = ? AND status IN ('completed', 'failed')
            """,
            (utc_now(), document_id, workspace_id),
        )
        if cursor.rowcount != 1:
            raise RuntimeError("Document status changed; try reprocessing again")
        return {"document_id": row["id"], "filename": row["filename"]}


def _tables_for_page(pdf: pdfplumber.PDF, index: int) -> str:
    if index >= len(pdf.pages):
        return ""
    try:
        tables = pdf.pages[index].extract_tables()
    except Exception:
        logger.exception("Table extraction failed on PDF page %d", index + 1)
        return ""
    rendered: list[str] = []
    for table in tables:
        rows = [
            " | ".join((cell or "").strip() for cell in row)
            for row in table
            if any(cell and cell.strip() for cell in row)
        ]
        if rows:
            rendered.append("[Extracted table]\n" + "\n".join(rows))
    return "\n\n".join(rendered)


def _ocr_page(page: pymupdf.Page) -> str:
    try:
        import pytesseract
        from PIL import Image
    except ImportError:
        logger.warning("OCR skipped: install pytesseract and Pillow to enable OCR")
        return ""
    try:
        pixmap = page.get_pixmap(dpi=220, alpha=False)
        image = Image.open(io.BytesIO(pixmap.tobytes("png")))
        return pytesseract.image_to_string(image).strip()
    except Exception:
        logger.exception("OCR failed on PDF page %d", page.number + 1)
        return ""


def _extract_pages(path: Path, settings: Settings) -> tuple[list[dict[str, Any]], list[int]]:
    pages: list[dict[str, Any]] = []
    ocr_empty_pages: list[int] = []
    with pymupdf.open(path) as document:
        try:
            table_pdf = pdfplumber.open(path)
        except Exception:
            table_pdf = None
            logger.exception("Could not open PDF for table extraction: %s", path.name)
        try:
            for index, page in enumerate(document):
                text = page.get_text("text").strip()
                native_characters = len(re.sub(r"\s+", "", text))
                logger.debug(
                    "PyMuPDF extracted %d non-whitespace characters from page %d of %s",
                    native_characters,
                    index + 1,
                    path.name,
                )
                if native_characters < settings.ocr_min_page_characters:
                    ocr_text = _ocr_page(page)
                    if ocr_text:
                        text = "\n".join(part for part in (text, ocr_text) if part)
                    else:
                        ocr_empty_pages.append(index + 1)
                if table_pdf is not None:
                    table_text = _tables_for_page(table_pdf, index)
                    if table_text:
                        text = "\n\n".join(part for part in (text, table_text) if part)
                pages.append({"page_number": index + 1, "text": text})
        finally:
            if table_pdf is not None:
                table_pdf.close()
    return pages, ocr_empty_pages


def chunk_page(text: str, max_chars: int = 1200, overlap: int = 180) -> list[str]:
    normalized = re.sub(r"[ \t]+", " ", text).strip()
    if not normalized:
        return []
    chunks: list[str] = []
    start = 0
    while start < len(normalized):
        hard_end = min(start + max_chars, len(normalized))
        end = hard_end
        if hard_end < len(normalized):
            minimum_end = start + max(1, max_chars * 3 // 5)
            line_boundary = normalized.rfind("\n", minimum_end, hard_end)
            if line_boundary > start:
                end = line_boundary
            else:
                whitespace_boundary = max(
                    normalized.rfind(" ", minimum_end, hard_end),
                    normalized.rfind("\t", minimum_end, hard_end),
                )
                if whitespace_boundary > start:
                    end = whitespace_boundary
                else:
                    next_whitespace = re.search(r"\s", normalized[hard_end:])
                    if next_whitespace:
                        end = hard_end + next_whitespace.start()
        chunk = normalized[start:end].strip()
        if chunk:
            chunks.append(chunk)
        if end >= len(normalized):
            break
        next_start = max(start + 1, end - overlap)
        while next_start > start and not normalized[next_start - 1].isspace():
            next_start -= 1
        if next_start <= start:
            next_start = end - overlap
            while next_start < end and not normalized[next_start].isspace():
                next_start += 1
            if next_start < end:
                next_start += 1
        start = max(start + 1, next_start)
    return chunks


def process_document(settings: Settings, document_id: str) -> None:
    path = settings.upload_dir / f"{document_id}.pdf"
    try:
        set_status(settings, document_id, "processing")
        pages, ocr_empty_pages = _extract_pages(path, settings)
        chunk_rows: list[dict[str, Any]] = []
        for page in pages:
            for chunk in chunk_page(page["text"]):
                chunk_rows.append(
                    {"page_number": page["page_number"], "text": chunk}
                )
        page_character_counts = [
            len(re.sub(r"\s+", "", page["text"])) for page in pages
        ]
        logger.debug(
            "Extracted text for document %s: non-whitespace characters per page=%s",
            document_id,
            page_character_counts,
        )

        vectors = None
        embedding_warning = None
        if chunk_rows:
            encoder = encoder_for(settings)
            vectors = encoder.encode([row["text"] for row in chunk_rows])
            if vectors is None:
                embedding_warning = (
                    "Semantic embeddings are unavailable; keyword search is available."
                )
            elif (
                len(vectors) != len(chunk_rows)
                or not vectors
                or not vectors[0]
                or any(
                    len(vector) != len(vectors[0])
                    or not all(math.isfinite(value) for value in vector)
                    for vector in vectors
                )
            ):
                logger.error(
                    "Embedding output did not match %d document chunks for %s; "
                    "indexing text for keyword search only",
                    len(chunk_rows),
                    document_id,
                )
                vectors = None
                embedding_warning = (
                    "Semantic embeddings could not be indexed; keyword search is available."
                )

        if not pages:
            raise ValueError("PDF contains no pages")

        with connection(settings.database_path) as conn:
            conn.execute("DELETE FROM chunks_fts WHERE document_id = ?", (document_id,))
            conn.execute("DELETE FROM pages WHERE document_id = ?", (document_id,))
            conn.executemany(
                "INSERT INTO pages (document_id, page_number, text) VALUES (?, ?, ?)",
                [
                    (document_id, page["page_number"], page["text"])
                    for page in pages
                ],
            )
            for index, row in enumerate(chunk_rows):
                cursor = conn.execute(
                    """
                    INSERT INTO chunks (document_id, page_number, text, embedding)
                    VALUES (?, ?, ?, ?)
                    """,
                    (
                        document_id,
                        row["page_number"],
                        row["text"],
                        json.dumps(vectors[index]) if vectors is not None else None,
                    ),
                )
                conn.execute(
                    "INSERT INTO chunks_fts (chunk_id, document_id, text) VALUES (?, ?, ?)",
                    (str(cursor.lastrowid), document_id, row["text"]),
                )
            if not chunk_rows:
                status = "failed"
                warning = (
                    "No extractable text was found in the PDF. Scanned pages require "
                    "Tesseract OCR; verify it is installed and available on PATH "
                    "if the PDF contains scanned text."
                )
            else:
                status = "completed"
                warnings = []
                if ocr_empty_pages:
                    warnings.append(
                        "No OCR text was extracted from page(s): "
                        + ", ".join(str(number) for number in ocr_empty_pages)
                        + ". Tesseract may be unavailable or the pages may be unreadable."
                    )
                if embedding_warning:
                    warnings.append(embedding_warning)
                warning = " ".join(warnings) or None
            conn.execute(
                """
                UPDATE documents
                SET status = ?, error = ?, updated_at = ?
                WHERE id = ?
                """,
                (status, warning, utc_now(), document_id),
            )
        if not chunk_rows:
            logger.error(
                "Document %s processing produced no indexable text: %d pages, "
                "non-whitespace characters per page=%s, OCR-empty pages=%s",
                document_id,
                len(pages),
                page_character_counts,
                ocr_empty_pages,
            )
            return
        logger.info(
            "Processed document %s: %d pages, %d chunks, %d embedded chunks",
            document_id,
            len(pages),
            len(chunk_rows),
            len(vectors) if vectors is not None else 0,
        )
    except Exception as exc:
        logger.exception("Document processing failed for %s", document_id)
        set_status(settings, document_id, "failed", f"Document processing failed: {exc}")


def get_document(
    settings: Settings, workspace_id: str, document_id: str
) -> dict[str, Any] | None:
    with connection(settings.database_path) as conn:
        row = conn.execute(
            """
            SELECT d.id, d.filename, d.status, d.created_at, d.updated_at, d.error,
                   (SELECT COUNT(*) FROM pages p WHERE p.document_id = d.id) AS page_count,
                   (SELECT COUNT(*) FROM chunks c WHERE c.document_id = d.id) AS chunk_count
            FROM documents d WHERE d.id = ? AND d.workspace_id = ?
            """,
            (document_id, workspace_id),
        ).fetchone()
    return dict(row) if row else None


def list_documents(
    settings: Settings, workspace_id: str, limit: int, offset: int
) -> list[dict[str, Any]]:
    with connection(settings.database_path) as conn:
        rows = conn.execute(
            """
            SELECT d.id, d.filename, d.status, d.created_at, d.updated_at, d.error,
                   (SELECT COUNT(*) FROM pages p WHERE p.document_id = d.id) AS page_count,
                   (SELECT COUNT(*) FROM chunks c WHERE c.document_id = d.id) AS chunk_count
            FROM documents d
            WHERE d.workspace_id = ?
            ORDER BY d.created_at DESC LIMIT ? OFFSET ?
            """,
            (workspace_id, limit, offset),
        ).fetchall()
    return [dict(row) for row in rows]


def document_source(
    document_id: str, filename: str, page_number: int, text: str
) -> dict[str, Any]:
    return {
        "document_id": document_id,
        "document": filename,
        "page": page_number,
        "text": text,
    }


def get_pages(
    settings: Settings, workspace_id: str, document_id: str
) -> list[dict[str, Any]]:
    with connection(settings.database_path) as conn:
        rows = conn.execute(
            """
            SELECT p.page_number, p.text, d.filename
            FROM pages p JOIN documents d ON d.id = p.document_id
            WHERE p.document_id = ? AND d.workspace_id = ?
            ORDER BY p.page_number
            """,
            (document_id, workspace_id),
        ).fetchall()
    return [dict(row) for row in rows]


def get_pages_for_documents(
    settings: Settings, workspace_id: str, document_ids: list[str]
) -> list[dict[str, Any]]:
    if not document_ids:
        return []
    with connection(settings.database_path) as conn:
        for document_id in document_ids:
            row = get_document_row(conn, document_id, workspace_id)
            if row is None:
                raise KeyError(document_id)
            if row["status"] != "completed":
                raise RuntimeError(f"Document {document_id} is not ready")
        placeholders = ",".join("?" for _ in document_ids)
        rows = conn.execute(
            f"""
            SELECT p.document_id, d.filename, p.page_number, p.text
            FROM pages p
            JOIN documents d ON d.id = p.document_id
            WHERE d.workspace_id = ? AND p.document_id IN ({placeholders})
            ORDER BY d.created_at, p.page_number
            """,
            [workspace_id, *document_ids],
        ).fetchall()
    return [dict(row) for row in rows]


def get_document_row(
    conn: sqlite3.Connection, document_id: str, workspace_id: str
) -> sqlite3.Row | None:
    return conn.execute(
        "SELECT id, filename, status FROM documents "
        "WHERE id = ? AND workspace_id = ?",
        (document_id, workspace_id),
    ).fetchone()
