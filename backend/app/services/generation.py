from __future__ import annotations

import logging
import re
from typing import Any
from urllib.parse import urlsplit

import httpx

from app.config import Settings
from app.services.text import lexical_terms

logger = logging.getLogger(__name__)
CITATION_PATTERN = re.compile(r"\[S(\d+)\]")
ANSWER_QUERY_FILLER = {
    "candidate",
    "describe",
    "document",
    "explain",
    "give",
    "list",
    "person",
    "please",
    "provide",
    "resume",
    "show",
    "summarize",
    "summary",
    "tell",
}
MIN_EXTRACTIVE_OVERLAP = 0.4
INSUFFICIENT_ANSWER = (
    "The available documents do not contain sufficient information to answer this question."
)
SECTION_QUERY_ALIASES = (
    ("CERTIFICATIONS", ("certification", "certificate", "course", "workshop", "bootcamp")),
    ("PROJECTS", ("project",)),
    ("EDUCATION", ("education", "college", "degree", "semester", "cgpa", "school marks")),
    ("INTERNSHIP EXPERIENCE", ("internship", "work experience")),
    ("TECHNICAL SKILLS", ("technical skill", "skill", "programming language")),
    ("HACKATHONS & LEADERSHIP", ("hackathon", "leadership")),
)
SOURCE_HEADING_TARGETS = {
    "certifications": "CERTIFICATIONS",
    "certificates": "CERTIFICATIONS",
    "certifications courses": "CERTIFICATIONS",
    "courses certifications": "CERTIFICATIONS",
    "certifications courses workshops": "CERTIFICATIONS",
    "courses and certifications": "CERTIFICATIONS",
    "technical skills": "TECHNICAL SKILLS",
    "skills": "TECHNICAL SKILLS",
    "education": "EDUCATION",
    "academic details": "EDUCATION",
    "internship experience": "INTERNSHIP EXPERIENCE",
    "internships": "INTERNSHIP EXPERIENCE",
    "internship": "INTERNSHIP EXPERIENCE",
    "work experience": "INTERNSHIP EXPERIENCE",
    "professional experience": "INTERNSHIP EXPERIENCE",
    "experience": "INTERNSHIP EXPERIENCE",
    "projects": "PROJECTS",
    "personal projects": "PROJECTS",
    "academic projects": "PROJECTS",
    "hackathons leadership": "HACKATHONS & LEADERSHIP",
    "hackathons and leadership": "HACKATHONS & LEADERSHIP",
    "hackathons": "HACKATHONS & LEADERSHIP",
    "leadership": "HACKATHONS & LEADERSHIP",
}
OTHER_SECTION_HEADINGS = {
    "summary",
    "profile",
    "languages",
    "awards",
    "achievements",
    "references",
    "interests",
    "additional information",
    "objective",
    "career objective",
    "publications",
    "positions of responsibility",
    "extracurricular activities",
    "co curricular activities",
    "volunteer experience",
    "personal details",
}


class OpenAICompatibleProvider:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    async def generate(self, system_prompt: str, user_prompt: str) -> str:
        api_key = (self.settings.ai_api_key or "").strip()
        base_url = self.settings.ai_base_url.strip().rstrip("/")
        model = self.settings.ai_model.strip()
        parsed_url = urlsplit(base_url)
        if not api_key:
            raise RuntimeError("AI_API_KEY is not configured")
        if parsed_url.scheme not in {"http", "https"} or not parsed_url.netloc:
            raise RuntimeError("AI_BASE_URL must be an absolute HTTP(S) URL")
        if not model:
            raise RuntimeError("AI_MODEL must not be empty")
        async with httpx.AsyncClient(timeout=45.0) as client:
            response = await client.post(
                f"{base_url}/chat/completions",
                headers={"Authorization": f"Bearer {api_key}"},
                json={
                    "model": model,
                    "temperature": 0.1,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                },
            )
        if response.is_error:
            logger.error(
                "AI provider returned HTTP %d",
                response.status_code,
            )
            raise RuntimeError(f"AI provider returned HTTP {response.status_code}")
        payload = response.json()
        try:
            content = payload["choices"][0]["message"]["content"]
        except (KeyError, IndexError, TypeError) as exc:
            raise RuntimeError("AI provider response did not contain message content") from exc
        if not isinstance(content, str) or not content.strip():
            raise RuntimeError("AI provider returned an empty response")
        return content.strip()


def evidence_prompt(sources: list[dict[str, Any]]) -> str:
    blocks = []
    for index, source in enumerate(sources, start=1):
        blocks.append(
            f"[S{index}] document_id={source['document_id']} "
            f"document={source['document']} page={source['page']}\n{source['text']}"
        )
    return "\n\n".join(blocks)


def validate_citations(text: str, source_count: int) -> list[int] | None:
    citations = [int(value) for value in CITATION_PATTERN.findall(text)]
    if not citations or any(value < 1 or value > source_count for value in citations):
        return None
    for line in text.splitlines():
        line = line.strip()
        if not line:
            continue
        sentences = re.split(r"(?<=\])\s+(?=[A-Z0-9])", line)
        for sentence in sentences:
            sentence_citations = CITATION_PATTERN.findall(sentence)
            content = CITATION_PATTERN.sub("", sentence).strip()
            if not content or not sentence_citations:
                return None
            if len(
                [
                    part
                    for part in re.split(r"(?<=[.!?])\s+", content)
                    if part.strip()
                ]
            ) > 1:
                return None
    return citations


def _heading_key(line: str) -> str:
    without_bullet = re.sub(r"^[\s•�*+-]+", "", line)
    return re.sub(r"[^a-z0-9]+", " ", without_bullet.casefold()).strip()


def sections_for_question(question: str) -> list[str]:
    normalized = re.sub(r"[^a-z0-9]+", " ", question.casefold()).strip()
    targets: list[str] = []
    for heading, aliases in SECTION_QUERY_ALIASES:
        for alias in aliases:
            alias_pattern = re.escape(alias).replace(r"\ ", r"\s+") + r"s?"
            if re.search(rf"\b{alias_pattern}\b", normalized):
                targets.append(heading)
                break
    return targets


def section_for_question(question: str) -> str | None:
    targets = sections_for_question(question)
    return targets[0] if targets else None


def _extract_section(
    target_heading: str, chunks: list[dict[str, Any]]
) -> tuple[str, list[dict[str, Any]]] | None:
    ordered_chunks = sorted(
        chunks,
        key=lambda item: (
            item.get("document_id", item.get("source", {}).get("document_id", "")),
            item.get("page_number", item.get("source", {}).get("page", 0)),
            item.get("id", 0),
        ),
    )
    chunks_by_document: dict[str, list[dict[str, Any]]] = {}
    for chunk in ordered_chunks:
        source = chunk.get("source", {})
        document_id = chunk.get("document_id", source.get("document_id", ""))
        chunks_by_document.setdefault(document_id, []).append(chunk)

    answer_parts: list[str] = [target_heading]
    sources: list[dict[str, Any]] = []
    seen_lines: set[str] = set()
    for document_chunks in chunks_by_document.values():
        collecting = False
        stopped = False
        page_parts: dict[tuple[str, int], dict[str, Any]] = {}
        page_order: list[tuple[str, int]] = []

        for chunk in document_chunks:
            source = chunk.get("source", {})
            document_id = chunk.get("document_id", source.get("document_id", ""))
            page_number = chunk.get("page_number", source.get("page"))
            filename = source.get("document", "")
            if not isinstance(page_number, int):
                continue
            captured_lines: list[str] = []

            for line in chunk.get("text", "").splitlines():
                clean = line.strip()
                if not clean:
                    continue
                heading_key = _heading_key(clean)
                matched_section = SOURCE_HEADING_TARGETS.get(heading_key)
                if matched_section == target_heading:
                    collecting = True
                    continue
                if heading_key in SOURCE_HEADING_TARGETS or heading_key in OTHER_SECTION_HEADINGS:
                    if collecting:
                        stopped = True
                        break
                    continue
                if not collecting:
                    continue
                line_key = " ".join(
                    re.sub(r"^[\s•�*+-]+", "", clean).casefold().split()
                )
                if line_key in seen_lines or not re.search(r"[a-z0-9]", line_key):
                    continue
                seen_lines.add(line_key)
                captured_lines.append(clean)

            if captured_lines:
                page_key = (document_id, page_number)
                if page_key not in page_parts:
                    page_parts[page_key] = {
                        "document_id": document_id,
                        "document": filename,
                        "page": page_number,
                        "lines": [],
                    }
                    page_order.append(page_key)
                page_parts[page_key]["lines"].extend(captured_lines)
            if stopped:
                break

        for page_key in page_order:
            page_part = page_parts[page_key]
            source = {
                "document_id": page_part["document_id"],
                "document": page_part["document"],
                "page": page_part["page"],
                "text": "\n".join(page_part["lines"]),
            }
            if not source["text"].strip():
                continue
            sources.append(source)
            source_number = len(sources)
            answer_parts.append(f"{source['text']} [S{source_number}]")

    if not sources:
        return None
    return "\n\n".join(answer_parts), sources


def extractive_answer(
    question: str, chunks: list[dict[str, Any]]
) -> tuple[str, list[dict[str, Any]]]:
    target_headings = sections_for_question(question)
    if target_headings:
        section_results = [
            _extract_section(heading, chunks) for heading in target_headings
        ]
        available_results = [
            result for result in section_results if result is not None
        ]
        if available_results:
            return (
                "\n\n".join(result[0] for result in available_results),
                [
                    source
                    for _, result_sources in available_results
                    for source in result_sources
                ],
            )

    query_terms = lexical_terms(question) - ANSWER_QUERY_FILLER
    if not query_terms:
        return INSUFFICIENT_ANSWER, []
    candidates: list[tuple[float, str, dict[str, Any]]] = []
    for chunk in chunks:
        for sentence in re.split(r"(?<=[.!?])\s+|\n+", chunk.get("text", "")):
            clean = sentence.strip()
            if not clean:
                continue
            sentence_terms = lexical_terms(clean)
            overlap = len(query_terms & sentence_terms) / len(query_terms)
            if overlap >= MIN_EXTRACTIVE_OVERLAP:
                candidates.append((overlap, clean, chunk["source"]))

    candidates.sort(key=lambda item: item[0], reverse=True)
    answer_parts: list[str] = []
    sources: list[dict[str, Any]] = []
    seen_sentences: set[str] = set()
    for _, sentence, source in candidates:
        sentence_key = " ".join(sentence.casefold().split())
        if sentence_key in seen_sentences:
            continue
        seen_sentences.add(sentence_key)
        if source not in sources:
            sources.append(source)
        answer_parts.append(f"{sentence} [S{sources.index(source) + 1}]")
        if len(answer_parts) >= 8:
            break
    if not answer_parts:
        return INSUFFICIENT_ANSWER, []
    return "\n".join(answer_parts), sources

def extractive_summary(
    chunks: list[dict[str, Any]], maximum_claims: int = 5
) -> list[dict[str, Any]]:
    claims: list[dict[str, Any]] = []
    seen: set[str] = set()
    for index, chunk in enumerate(chunks):
        for sentence in re.split(r"(?<=[.!?])\s+", chunk["text"]):
            clean = sentence.strip()
            normalized = clean.casefold()
            if len(clean) < 25 or normalized in seen:
                continue
            seen.add(normalized)
            claims.append(
                {"claim": f"{clean} [S{index + 1}]", "sources": [chunk["source"]]}
            )
            break
        if len(claims) >= maximum_claims:
            break
    return claims


def cited_claims(text: str, sources: list[dict[str, Any]]) -> list[dict[str, Any]]:
    claims: list[dict[str, Any]] = []
    for line in text.splitlines():
        line = line.strip()
        if not line:
            continue
        for claim in re.split(r"(?<=\])\s+(?=[A-Z0-9])", line):
            cited_ids = list(
                dict.fromkeys(int(value) for value in CITATION_PATTERN.findall(claim))
            )
            claim_sources = [sources[index - 1] for index in cited_ids]
            claims.append({"claim": claim.strip(), "sources": claim_sources})
    return claims


async def generate_grounded_text(
    provider: OpenAICompatibleProvider,
    system_prompt: str,
    user_prompt: str,
    sources: list[dict[str, Any]],
) -> tuple[str, list[dict[str, Any]]] | None:
    if not (provider.settings.ai_api_key or "").strip():
        return None
    try:
        generated = await provider.generate(system_prompt, user_prompt)
    except Exception:
        logger.exception("Configured AI provider request failed; using extractive fallback")
        return None
    citation_ids = validate_citations(generated, len(sources))
    if citation_ids is None:
        logger.warning("AI response did not contain valid per-sentence citations")
        return None
    selected_ids = list(dict.fromkeys(citation_ids))
    citation_map = {
        source_id: index for index, source_id in enumerate(selected_ids, start=1)
    }
    remapped_text = CITATION_PATTERN.sub(
        lambda match: f"[S{citation_map[int(match.group(1))]}]", generated
    )
    return remapped_text, [sources[index - 1] for index in selected_ids]
