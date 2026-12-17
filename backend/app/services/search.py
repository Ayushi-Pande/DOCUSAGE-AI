from __future__ import annotations

import json
import heapq
import logging
import math
import sqlite3
from collections import defaultdict
from typing import Any

from app.config import Settings
from app.database import connection
from app.services.documents import document_source, get_document_row
from app.services.embeddings import encoder_for
from app.services.text import lexical_terms

logger = logging.getLogger(__name__)


def _fts_query(query: str) -> str:
    tokens = sorted(lexical_terms(query))
    return " OR ".join(f'"{token.replace(chr(34), chr(34) * 2)}"' for token in tokens)


def _validate_document_ids(
    conn: sqlite3.Connection,
    workspace_id: str,
    document_ids: list[str] | None,
) -> list[str] | None:
    if document_ids is None:
        return None
    for document_id in document_ids:
        row = get_document_row(conn, document_id, workspace_id)
        if row is None:
            raise KeyError(document_id)
        if row["status"] != "completed":
            raise RuntimeError(f"Document {document_id} is not ready")
    return document_ids


def _keyword_results(
    conn: sqlite3.Connection,
    workspace_id: str,
    query: str,
    document_ids: list[str] | None,
    limit: int,
) -> list[dict[str, Any]]:
    match_query = _fts_query(query)
    if not match_query:
        return []
    clauses = ["chunks_fts MATCH ?", "d.status = 'completed'", "d.workspace_id = ?"]
    params: list[Any] = [match_query, workspace_id]
    if document_ids:
        clauses.append("c.document_id IN (" + ",".join("?" for _ in document_ids) + ")")
        params.extend(document_ids)
    params.append(limit)
    rows = conn.execute(
        f"""
        SELECT c.id, c.document_id, d.filename, c.page_number, c.text,
               bm25(chunks_fts) AS rank
        FROM chunks_fts
        JOIN chunks c ON c.id = CAST(chunks_fts.chunk_id AS INTEGER)
        JOIN documents d ON d.id = c.document_id
        WHERE {' AND '.join(clauses)}
        ORDER BY rank
        LIMIT ?
        """,
        params,
    ).fetchall()
    if not rows:
        return []
    ranks = [float(row["rank"]) for row in rows]
    low, high = min(ranks), max(ranks)
    return [
        {
            "id": row["id"],
            "document_id": row["document_id"],
            "filename": row["filename"],
            "page_number": row["page_number"],
            "text": row["text"],
            "keyword_score": 1.0 if high == low else (high - float(row["rank"])) / (high - low),
        }
        for row in rows
    ]


def _semantic_results(
    conn: sqlite3.Connection,
    settings: Settings,
    workspace_id: str,
    query: str,
    document_ids: list[str] | None,
    limit: int,
) -> list[dict[str, Any]]:
    encoder = encoder_for(settings)
    query_vectors = encoder.encode([query])
    if not query_vectors:
        return []
    query_vector = query_vectors[0]
    query_norm = math.sqrt(sum(float(value) ** 2 for value in query_vector))
    if not query_vector or query_norm == 0 or not all(
        math.isfinite(value) for value in query_vector
    ):
        logger.error("Semantic query encoder produced an invalid vector")
        return []
    sql = """
        SELECT c.id, c.document_id, d.filename, c.page_number, c.text, c.embedding
        FROM chunks c JOIN documents d ON d.id = c.document_id
        WHERE c.embedding IS NOT NULL AND d.status = 'completed'
            AND d.workspace_id = ?
    """
    params: list[Any] = [workspace_id]
    if document_ids:
        sql += " AND c.document_id IN (" + ",".join("?" for _ in document_ids) + ")"
        params.extend(document_ids)
    top_scores: list[tuple[float, int, dict[str, Any]]] = []
    scored_vectors = 0
    for row in conn.execute(sql, params):
        try:
            vector = json.loads(row["embedding"])
        except (TypeError, json.JSONDecodeError):
            logger.warning("Skipping malformed embedding for chunk %s", row["id"])
            continue
        if (
            not isinstance(vector, list)
            or len(vector) != len(query_vector)
            or not all(
                isinstance(value, (int, float)) and math.isfinite(value)
                for value in vector
            )
        ):
            logger.warning("Skipping embedding with incompatible dimensions: %s", row["id"])
            continue
        vector_norm = math.sqrt(sum(float(value) ** 2 for value in vector))
        if vector_norm == 0:
            logger.warning("Skipping zero-norm embedding for chunk %s", row["id"])
            continue
        score = sum(
            float(left) * float(right)
            for left, right in zip(query_vector, vector)
        ) / (query_norm * vector_norm)
        scored_vectors += 1
        result = {
            "id": row["id"],
            "document_id": row["document_id"],
            "filename": row["filename"],
            "page_number": row["page_number"],
            "text": row["text"],
            "semantic_score": score,
        }
        entry = (score, row["id"], result)
        if len(top_scores) < limit:
            heapq.heappush(top_scores, entry)
        elif entry[:2] > top_scores[0][:2]:
            heapq.heapreplace(top_scores, entry)
    results = [
        item
        for _, _, item in sorted(top_scores, key=lambda entry: (entry[0], entry[1]), reverse=True)
    ]
    logger.debug(
        "Semantic retrieval: document_filter=%s query_dimensions=%d "
        "scored_vectors=%d top_scores=%s",
        document_ids,
        len(query_vector),
        scored_vectors,
        [
            (
                item["document_id"],
                item["page_number"],
                round(item["semantic_score"], 4),
            )
            for item in results[:5]
        ],
    )
    return results


def search_chunks(
    settings: Settings,
    workspace_id: str,
    query: str,
    document_ids: list[str] | None,
    top_k: int,
) -> tuple[list[dict[str, Any]], list[str]]:
    with connection(settings.database_path) as conn:
        _validate_document_ids(conn, workspace_id, document_ids)
        keyword = _keyword_results(
            conn, workspace_id, query, document_ids, max(top_k * 4, 20)
        )
        semantic = _semantic_results(
            conn, settings, workspace_id, query, document_ids, max(top_k * 4, 20)
        )
        retrieval = ["keyword"]
        if semantic:
            retrieval.append("semantic")
        merged: dict[int, dict[str, Any]] = {}
        for rank, item in enumerate(keyword):
            target = merged.setdefault(item["id"], item.copy())
            target["keyword_score"] = item["keyword_score"]
            target["keyword_rank"] = rank
        for rank, item in enumerate(semantic):
            target = merged.setdefault(item["id"], item.copy())
            target["semantic_score"] = item["semantic_score"]
            target["semantic_rank"] = rank
        has_keyword = bool(keyword)
        has_semantic = bool(semantic)
        keyword_weight = 0.55 if has_semantic else 1.0
        semantic_weight = 0.45 if has_keyword else 1.0
        rrf_constant = 60
        for item in merged.values():
            keyword_rank = item.get("keyword_rank")
            semantic_rank = item.get("semantic_rank")
            keyword_component = (
                keyword_weight * (rrf_constant + 1) / (rrf_constant + keyword_rank + 1)
                if keyword_rank is not None
                else 0.0
            )
            semantic_component = (
                semantic_weight * (rrf_constant + 1) / (rrf_constant + semantic_rank + 1)
                if semantic_rank is not None
                else 0.0
            )
            item["score"] = keyword_component + semantic_component
        ranked_results = sorted(
            merged.values(), key=lambda item: item["score"], reverse=True
        )
        deduplicated: list[dict[str, Any]] = []
        seen_text: set[str] = set()
        for item in ranked_results:
            normalized_text = " ".join(item["text"].casefold().split())
            if normalized_text in seen_text:
                continue
            seen_text.add(normalized_text)
            deduplicated.append(item)
            if len(deduplicated) == top_k:
                break
        results = deduplicated
    for item in results:
        item["source"] = document_source(
            item["document_id"],
            item["filename"],
            item["page_number"],
            item["text"],
        )
    logger.debug(
        "Hybrid retrieval: document_filter=%s keyword_count=%d semantic_count=%d "
        "returned_count=%d ranked_results=%s",
        document_ids,
        len(keyword),
        len(semantic),
        len(results),
        [
            (
                item["document_id"],
                item["page_number"],
                round(item["score"], 4),
                round(item.get("semantic_score", 0.0), 4),
            )
            for item in results[:5]
        ],
    )
    return results, retrieval


def chunks_for_documents(
    settings: Settings,
    workspace_id: str,
    document_ids: list[str],
    per_document: int = 100,
) -> list[dict[str, Any]]:
    if not document_ids:
        return []
    with connection(settings.database_path) as conn:
        _validate_document_ids(conn, workspace_id, document_ids)
        rows = conn.execute(
            """
            SELECT c.id, c.document_id, d.filename, c.page_number, c.text
            FROM chunks c JOIN documents d ON d.id = c.document_id
            WHERE d.workspace_id = ? AND c.document_id IN ("""
            + ",".join("?" for _ in document_ids)
            + """)
            ORDER BY c.document_id, c.page_number, c.id
            """,
            [workspace_id, *document_ids],
        ).fetchall()
    per_doc_counts: dict[str, int] = defaultdict(int)
    result: list[dict[str, Any]] = []
    for row in rows:
        if per_doc_counts[row["document_id"]] >= per_document:
            continue
        per_doc_counts[row["document_id"]] += 1
        item = dict(row)
        item["source"] = document_source(
            row["document_id"], row["filename"], row["page_number"], row["text"]
        )
        result.append(item)
    return result
