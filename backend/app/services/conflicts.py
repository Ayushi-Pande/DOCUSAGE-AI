from __future__ import annotations

import re
from itertools import combinations
from typing import Any

from app.config import Settings
from app.services.search import chunks_for_documents

WORD_PATTERN = re.compile(r"[^\W_]+", re.UNICODE)
NUMBER_PATTERN = re.compile(r"\b\d+(?:[.,]\d+)?%?\b")
NEGATIONS = {"not", "no", "never", "without", "cannot", "can't", "neither"}
IGNORED_TERMS = {
    "about", "after", "also", "been", "before", "being", "from", "have",
    "into", "more", "most", "over", "same", "than", "that", "their",
    "there", "these", "they", "this", "those", "were", "what", "when",
    "where", "which", "with", "would",
}


def _sentences(
    chunks: list[dict[str, Any]], maximum_per_document: int = 40
) -> list[dict[str, Any]]:
    sentences: list[dict[str, Any]] = []
    document_counts: dict[str, int] = {}
    for chunk in chunks:
        for sentence in re.split(r"(?<=[.!?])\s+", chunk["text"]):
            text = sentence.strip()
            if not text:
                continue
            document_id = chunk["document_id"]
            if document_counts.get(document_id, 0) >= maximum_per_document:
                break
            item = chunk.copy()
            item["text"] = text
            item["source"] = {**chunk["source"], "text": text}
            sentences.append(item)
            document_counts[document_id] = document_counts.get(document_id, 0) + 1
    return sentences


def detect_possible_conflicts(
    settings: Settings, workspace_id: str, document_ids: list[str]
) -> list[dict[str, Any]]:
    chunks = chunks_for_documents(
        settings, workspace_id, document_ids, per_document=20
    )
    sentences = _sentences(chunks)
    conflicts: list[dict[str, Any]] = []
    seen: set[tuple[int, int]] = set()
    for left, right in combinations(sentences, 2):
        if left["document_id"] == right["document_id"]:
            continue
        left_terms = {
            term.lower()
            for term in WORD_PATTERN.findall(left["text"])
            if len(term) > 2 and term.lower() not in IGNORED_TERMS
        }
        right_terms = {
            term.lower()
            for term in WORD_PATTERN.findall(right["text"])
            if len(term) > 2 and term.lower() not in IGNORED_TERMS
        }
        shared = left_terms & right_terms
        if len(shared) < 2:
            continue
        left_numbers = set(NUMBER_PATTERN.findall(left["text"]))
        right_numbers = set(NUMBER_PATTERN.findall(right["text"]))
        left_negated = bool(left_terms & NEGATIONS)
        right_negated = bool(right_terms & NEGATIONS)
        if left_numbers and right_numbers and left_numbers != right_numbers:
            reason = "The passages state different numeric values for overlapping information."
        elif left_negated != right_negated:
            reason = "The passages express opposite explicit negation for overlapping information."
        else:
            continue
        pair = tuple(sorted((left["id"], right["id"])))
        if pair in seen:
            continue
        seen.add(pair)
        conflicts.append(
            {
                "reason": reason,
                "sources": [left["source"], right["source"]],
            }
        )
    return conflicts
