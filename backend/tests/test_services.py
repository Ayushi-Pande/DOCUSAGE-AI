from __future__ import annotations

import asyncio
from types import SimpleNamespace

from app.services.documents import chunk_page
from app.services.generation import (
    cited_claims,
    extractive_answer,
    generate_grounded_text,
    validate_citations,
)


def test_ai_citations_are_required_for_each_sentence() -> None:
    valid = "Revenue increased. [S1]\nProfit improved. [S2]"
    uncited_sentence = "Revenue increased. Profit improved. [S1]"

    assert validate_citations(valid, source_count=2) == [1, 2]
    assert validate_citations(uncited_sentence, source_count=1) is None
    assert validate_citations("Claim. [S2]", source_count=1) is None


def test_summary_claims_keep_their_own_source() -> None:
    sources = [
        {"document_id": "doc-1", "document": "a.pdf", "page": 1, "text": "Revenue increased."},
        {"document_id": "doc-2", "document": "b.pdf", "page": 3, "text": "Profit improved."},
    ]
    claims = cited_claims(
        "Revenue increased. [S1] Profit improved. [S2]", sources
    )

    assert claims == [
        {"claim": "Revenue increased. [S1]", "sources": [sources[0]]},
        {"claim": "Profit improved. [S2]", "sources": [sources[1]]},
    ]


def _chunk(document_id: str, page: int, text: str, document: str = "resume.pdf") -> dict:
    source = {
        "document_id": document_id,
        "document": document,
        "page": page,
        "text": text,
    }
    return {
        "document_id": document_id,
        "page_number": page,
        "text": text,
        "source": source,
    }


def test_chunk_page_keeps_word_boundaries_and_overlapping_context() -> None:
    text = " ".join(f"token{index}" for index in range(80))
    chunks = chunk_page(text, max_chars=64, overlap=16)

    assert len(chunks) > 1
    assert {
        token for chunk in chunks for token in chunk.split()
    } == set(text.split())
    for chunk in chunks:
        start = text.index(chunk)
        end = start + len(chunk)
        assert start == 0 or text[start - 1].isspace()
        assert end == len(text) or text[end].isspace()


def test_section_extraction_reconstructs_overlapping_chunks_across_pages() -> None:
    chunks = [
        _chunk(
            "doc-1",
            1,
            "CERTIFICATIONS\nAWS Cloud Practitioner — Amazon Web Services\n"
            "Data Analysis Course",
        ),
        _chunk(
            "doc-1",
            1,
            "Data Analysis Course\nCourse provider: Open Learning Institute",
        ),
        _chunk(
            "doc-1",
            2,
            "Course completed in 2026.\nPROJECTS\nCampus Navigator",
        ),
    ]

    answer, sources = extractive_answer(
        "List certifications, courses, workshops and bootcamps with issuers.",
        chunks,
    )

    assert "AWS Cloud Practitioner" in answer
    assert answer.count("Data Analysis Course") == 1
    assert "Course provider: Open Learning Institute" in answer
    assert "Course completed in 2026" in answer
    assert "Campus Navigator" not in answer
    assert "[S1]" in answer and "[S2]" in answer
    assert [(source["document_id"], source["page"]) for source in sources] == [
        ("doc-1", 1),
        ("doc-1", 2),
    ]


def test_resume_question_categories_extract_complete_cited_sections() -> None:
    resume_page = "\n".join(
        [
            "CERTIFICATIONS",
            "AWS Certified Developer — Amazon Web Services",
            "Secure Coding Workshop — OWASP",
            "PROJECTS",
            "Campus Navigator",
            "Description: A campus map and event discovery platform.",
            "Technologies: Python, FastAPI, SQLite.",
            "EDUCATION",
            "North Valley College — Bachelor of Computer Applications",
            "Semester: 6; CGPA: 8.7; School marks: 91%.",
            "INTERNSHIP EXPERIENCE",
            "Backend Intern — Acme Labs",
            "Dates: June 2025 to August 2025.",
            "TECHNICAL SKILLS",
            "Languages: Python, Java.",
            "Frameworks: FastAPI, React.",
            "HACKATHONS & LEADERSHIP",
            "Campus Innovation Hackathon — finalist.",
            "Led the student technology club.",
            "LANGUAGES",
            "English, Hindi.",
        ]
    )
    chunks = [_chunk("resume-1", 1, resume_page)]
    cases = (
        (
            "List all certifications, courses, workshops and bootcamps with issuing organizations.",
            ("AWS Certified Developer", "Amazon Web Services", "OWASP"),
            ("Campus Navigator",),
        ),
        (
            "List all projects with complete names, descriptions and technologies.",
            ("Campus Navigator", "campus map", "Python, FastAPI, SQLite"),
            ("North Valley College",),
        ),
        (
            "Give complete education details including college, degree, semester, CGPA and school marks.",
            ("North Valley College", "Bachelor of Computer Applications", "CGPA: 8.7"),
            ("Backend Intern",),
        ),
        (
            "List all internship experiences with organizations and dates.",
            ("Backend Intern", "Acme Labs", "June 2025 to August 2025"),
            ("Campus Innovation Hackathon",),
        ),
        (
            "List all technical skills by category.",
            ("Languages: Python, Java", "Frameworks: FastAPI, React"),
            ("North Valley College",),
        ),
        (
            "List all hackathons and leadership experiences.",
            ("Campus Innovation Hackathon", "student technology club"),
            ("Campus Navigator",),
        ),
    )

    for question, expected, excluded in cases:
        answer, sources = extractive_answer(question, chunks)
        assert all(fragment.casefold() in answer.casefold() for fragment in expected)
        assert all(fragment.casefold() not in answer.casefold() for fragment in excluded)
        assert "[S1]" in answer
        assert len(sources) == 1
        assert sources[0]["document_id"] == "resume-1"
        assert sources[0]["page"] == 1


def test_duplicate_document_chunks_do_not_duplicate_section_content() -> None:
    content = "PROJECTS\nCivic Data Dashboard\nTechnologies: Python and SQLite."
    chunks = [
        _chunk("doc-1", 1, content, "resume-a.pdf"),
        _chunk("doc-2", 1, content, "resume-b.pdf"),
    ]

    answer, sources = extractive_answer("List all projects and technologies.", chunks)

    assert answer.count("Civic Data Dashboard") == 1
    assert len(sources) == 1
    assert sources[0]["document_id"] in {"doc-1", "doc-2"}


def test_missing_section_returns_insufficient_evidence_without_sources() -> None:
    answer, sources = extractive_answer(
        "List certifications, courses and workshops.", []
    )

    assert answer == (
        "The available documents do not contain sufficient information to answer this question."
    )
    assert sources == []


def test_generated_citations_are_remapped_to_returned_source_order() -> None:
    sources = [
        {"document_id": f"doc-{index}", "document": "resume.pdf", "page": index, "text": "Evidence"}
        for index in (1, 2, 3)
    ]

    class Provider:
        settings = SimpleNamespace(ai_api_key="configured")

        async def generate(self, system_prompt: str, user_prompt: str) -> str:
            return "First claim. [S3]\nSecond claim. [S1]"

    result = asyncio.run(
        generate_grounded_text(
            Provider(),
            "Use evidence only.",
            "Question",
            sources,
        )
    )

    assert result == (
        "First claim. [S1]\nSecond claim. [S2]",
        [sources[2], sources[0]],
    )
