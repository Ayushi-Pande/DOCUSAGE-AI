from __future__ import annotations

import io
import json
from dataclasses import replace

import httpx
import pymupdf
from PIL import Image, ImageDraw, ImageFont
from fastapi.testclient import TestClient
import pytest

from app.config import REQUIRED_FRONTEND_ORIGINS, Settings
from app.database import connection
from tests.conftest import pdf_upload


def upload(client: TestClient, make_pdf, filename: str, *pages: str) -> str:
    response = client.post(
        "/api/documents/upload",
        files=pdf_upload(make_pdf(*pages), filename),
    )
    assert response.status_code == 202, response.text
    return response.json()["document_id"]


@pytest.mark.parametrize(
    "origin",
    [
        "https://docusage-ai.vercel.app",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
)
def test_cors_preflight_allows_frontend_origins(client, origin: str) -> None:
    response = client.options(
        "/api/workspaces/me",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": (
                "content-type,x-workspace-id,x-workspace-key"
            ),
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == origin
    assert response.headers["access-control-allow-credentials"] == "true"
    assert "GET" in response.headers["access-control-allow-methods"]
    assert "content-type" in response.headers["access-control-allow-headers"].lower()
    assert "x-workspace-id" in response.headers["access-control-allow-headers"].lower()
    assert "x-workspace-key" in response.headers["access-control-allow-headers"].lower()


def test_cors_settings_keep_required_origins_and_reject_wildcard(monkeypatch) -> None:
    monkeypatch.setenv("FRONTEND_ORIGINS", "https://preview.example.com,*")

    origins = Settings.from_env().frontend_origins

    assert all(origin in origins for origin in REQUIRED_FRONTEND_ORIGINS)
    assert "https://preview.example.com" in origins
    assert "*" not in origins


def test_upload_extract_search_chat_summary_and_status(client, make_pdf) -> None:
    document_id = upload(
        client,
        make_pdf,
        "annual-report.pdf",
        "Page one contains general background information for the company.",
        "Revenue increased by 12 percent in 2024 according to the annual report.",
    )
    status = client.get(f"/api/documents/{document_id}/status")
    assert status.status_code == 200
    assert status.json()["status"] == "completed"
    assert status.json()["page_count"] == 2

    listed = client.get("/api/documents").json()["documents"]
    assert listed[0]["document_id"] == document_id
    assert listed[0]["chunk_count"] >= 2

    results = client.post(
        "/api/search",
        json={"query": "revenue increased 12 percent", "document_ids": [document_id]},
    ).json()
    assert results["results"]
    assert results["results"][0]["source"]["page"] == 2
    assert results["results"][0]["source"]["document_id"] == document_id

    answer = client.post(
        "/api/chat/ask",
        json={"question": "How much did revenue increase?", "document_ids": [document_id]},
    ).json()
    assert answer["answer_type"] == "extractive_fallback"
    assert "12 percent" in answer["answer"]
    assert answer["sources"][0]["page"] == 2
    assert set(answer["sources"][0]) == {"document_id", "document", "page", "text"}

    summary = client.get(f"/api/documents/{document_id}/summary")
    assert summary.status_code == 200
    assert summary.json()["summary_type"] == "extractive_fallback"
    assert summary.json()["claims"]
    assert summary.json()["claims"][0]["sources"][0]["page"] in (1, 2)


def test_insufficient_evidence_has_no_sources(client, make_pdf) -> None:
    document_id = upload(
        client,
        make_pdf,
        "report.pdf",
        "The report discusses employee training and office facilities. "
        "The report publication date is December 16, 2026.",
    )
    response = client.post(
        "/api/chat/ask",
        json={"question": "What was the spacecraft launch date?", "document_ids": [document_id]},
    )
    assert response.status_code == 200, response.text
    assert response.json()["answer_type"] == "insufficient_evidence"
    assert "do not contain sufficient information" in response.json()["answer"]
    assert response.json()["sources"] == []


def test_chat_uses_retrieved_evidence_for_compound_resume_question(
    client, make_pdf
) -> None:
    document_id = upload(
        client,
        make_pdf,
        "experience.pdf",
        "Experience includes backend API development and database design.",
    )
    response = client.post(
        "/api/chat/ask",
        json={
            "question": "Summarize the work experience.",
            "document_ids": [document_id],
        },
    )

    assert response.status_code == 200
    result = response.json()
    assert result["answer_type"] == "extractive_fallback"
    assert "Experience includes backend API development" in result["answer"]
    assert result["sources"] == [
        {
            "document_id": document_id,
            "document": "experience.pdf",
            "page": 1,
            "text": "Experience includes backend API development and database design.",
        }
    ]


def test_chat_reconstructs_section_across_pages(client, make_pdf) -> None:
    document_id = upload(
        client,
        make_pdf,
        "certifications.pdf",
        "CERTIFICATIONS\nAWS Cloud Practitioner — Amazon Web Services\nData Analysis Course",
        "Course provider: Open Learning Institute.\nCourse completed in 2026.\n"
        "PROJECTS\nCampus Navigator",
    )
    response = client.post(
        "/api/chat/ask",
        json={
            "question": "List all certifications and courses with issuing organizations.",
            "document_ids": [document_id],
        },
    )

    assert response.status_code == 200
    result = response.json()
    assert result["answer_type"] == "extractive_fallback"
    assert "AWS Cloud Practitioner" in result["answer"]
    assert "Open Learning Institute" in result["answer"]
    assert "Course completed in 2026" in result["answer"]
    assert "Campus Navigator" not in result["answer"]
    assert [source["page"] for source in result["sources"]] == [1, 2]
    assert all(source["document_id"] == document_id for source in result["sources"])


def test_search_document_filter_excludes_other_completed_documents(
    client, make_pdf
) -> None:
    included = upload(
        client, make_pdf, "included.pdf", "Unique cobalt falcon project evidence."
    )
    excluded = upload(
        client, make_pdf, "excluded.pdf", "Unique amber otter project evidence."
    )

    unfiltered = client.post(
        "/api/search",
        json={"query": "cobalt falcon"},
    )
    assert unfiltered.status_code == 200
    assert unfiltered.json()["results"][0]["source"]["document_id"] == included

    response = client.post(
        "/api/search",
        json={"query": "cobalt falcon", "document_ids": [excluded]},
    )

    assert response.status_code == 200
    assert response.json()["results"] == []


def test_search_deduplicates_identical_uploads(client, make_pdf) -> None:
    content = "Repeated document content about secure deployment practices."
    first = upload(client, make_pdf, "copy-a.pdf", content)
    second = upload(client, make_pdf, "copy-b.pdf", content)

    response = client.post(
        "/api/search",
        json={"query": "secure deployment practices"},
    )

    results = response.json()["results"]
    assert len(results) == 1
    assert results[0]["source"]["document_id"] in {first, second}


def test_semantic_search_uses_cosine_and_skips_invalid_embedding_dimensions(
    client, make_pdf, monkeypatch
) -> None:
    document_id = upload(
        client,
        make_pdf,
        "semantic.pdf",
        "Monetary resources were distributed among the operational teams.",
        "Employee onboarding and workplace safety procedures are documented.",
    )
    with connection(client.app.state.settings.database_path) as conn:
        rows = conn.execute(
            "SELECT id, page_number FROM chunks WHERE document_id = ? ORDER BY page_number",
            (document_id,),
        ).fetchall()
        assert len(rows) == 2
        conn.execute(
            "UPDATE chunks SET embedding = ? WHERE id = ?",
            (json.dumps([1.0, 0.0]), rows[0]["id"]),
        )
        conn.execute(
            "UPDATE chunks SET embedding = ? WHERE id = ?",
            (json.dumps([1.0, 0.0, 0.0]), rows[1]["id"]),
        )

    class QueryEncoder:
        def encode(self, texts: list[str]) -> list[list[float]]:
            return [[1.0, 0.0] for _ in texts]

    monkeypatch.setattr("app.services.search.encoder_for", lambda settings: QueryEncoder())
    response = client.post(
        "/api/search",
        json={
            "query": "funding allocation",
            "document_ids": [document_id],
        },
    )

    assert response.status_code == 200
    result = response.json()
    assert result["retrieval"] == ["keyword", "semantic"]
    assert [item["source"]["page"] for item in result["results"]] == [1]
    assert result["results"][0]["source"]["document_id"] == document_id


def test_hybrid_search_fuses_keyword_and_semantic_ranks(client, make_pdf, monkeypatch) -> None:
    document_id = upload(
        client,
        make_pdf,
        "hybrid.pdf",
        "The first indexed passage describes project delivery schedules.",
        "The second indexed passage describes approved resource funding.",
        "The third indexed passage describes employee training programs.",
    )
    with connection(client.app.state.settings.database_path) as conn:
        rows = conn.execute(
            """
            SELECT c.id, c.document_id, d.filename, c.page_number, c.text
            FROM chunks c JOIN documents d ON d.id = c.document_id
            WHERE c.document_id = ? ORDER BY c.page_number
            """,
            (document_id,),
        ).fetchall()
    passages = [dict(row) for row in rows]

    def keyword_results(conn, workspace_id, query, document_ids, limit):
        return [
            {**passages[1], "keyword_score": 0.9},
            {**passages[0], "keyword_score": 0.5},
        ]

    def semantic_results(conn, settings, workspace_id, query, document_ids, limit):
        return [
            {**passages[1], "semantic_score": 0.95},
            {**passages[2], "semantic_score": 0.4},
        ]

    monkeypatch.setattr("app.services.search._keyword_results", keyword_results)
    monkeypatch.setattr("app.services.search._semantic_results", semantic_results)
    response = client.post(
        "/api/search",
        json={
            "query": "funding",
            "document_ids": [document_id],
            "top_k": 3,
        },
    )

    assert response.status_code == 200, response.text
    result = response.json()
    assert result["retrieval"] == ["keyword", "semantic"]
    assert [item["source"]["page"] for item in result["results"]] == [2, 1, 3]


def test_duplicate_results_do_not_consume_the_requested_search_limit(
    client, make_pdf
) -> None:
    repeated = "Shared secure deployment practices from the team handbook."
    upload(client, make_pdf, "copy-a.pdf", repeated)
    upload(client, make_pdf, "copy-b.pdf", repeated)
    distinct = upload(
        client,
        make_pdf,
        "distinct.pdf",
        "Secure deployment practices include rotating service credentials monthly.",
    )

    response = client.post(
        "/api/search",
        json={"query": "secure deployment practices", "top_k": 2},
    )

    results = response.json()["results"]
    assert len(results) == 2
    assert any(item["source"]["document_id"] == distinct for item in results)


def test_upload_rejects_non_pdf_and_unknown_document(client) -> None:
    response = client.post(
        "/api/documents/upload",
        files={"file": ("notes.pdf", b"not a PDF", "application/pdf")},
    )
    assert response.status_code == 400
    assert client.get("/api/documents/missing/status").status_code == 404


def test_compare_detects_numeric_disagreement_with_page_sources(client, make_pdf) -> None:
    first = upload(
        client, make_pdf, "first.pdf", "Revenue reached 10 million dollars in 2024."
    )
    second = upload(
        client, make_pdf, "second.pdf", "Revenue reached 12 million dollars in 2024."
    )
    response = client.post(
        "/api/compare", json={"document_ids": [first, second]}
    )
    assert response.status_code == 200
    conflicts = response.json()["conflicts"]
    assert conflicts
    assert {source["document_id"] for source in conflicts[0]["sources"]} == {
        first,
        second,
    }
    assert all(source["page"] == 1 for source in conflicts[0]["sources"])


def test_duplicate_compare_ids_are_rejected(client) -> None:
    response = client.post(
        "/api/compare", json={"document_ids": ["same-id", "same-id"]}
    )
    assert response.status_code == 422


def test_three_page_pdf_text_and_chunk_metadata_are_indexed(client, make_pdf) -> None:
    page_texts = (
        "Page one contains the verified project overview and objectives.",
        "Page two contains the verified schedule and completion milestones.",
        "Page three contains the verified budget and approval details.",
    )
    document_id = upload(client, make_pdf, "three-pages.pdf", *page_texts)
    pdf_path = client.app.state.settings.upload_dir / f"{document_id}.pdf"

    with pymupdf.open(pdf_path) as document:
        extracted = [page.get_text("text").strip() for page in document]
    assert len(extracted) == 3
    for text in page_texts:
        assert any(text in page_text for page_text in extracted)

    status = client.get(f"/api/documents/{document_id}/status").json()
    assert status["status"] == "completed"
    assert status["page_count"] == 3
    assert status["chunk_count"] == 3

    with connection(client.app.state.settings.database_path) as conn:
        chunk_rows = conn.execute(
            "SELECT document_id, page_number, text FROM chunks "
            "WHERE document_id = ? ORDER BY page_number",
            (document_id,),
        ).fetchall()
        fts_count = conn.execute(
            "SELECT COUNT(*) FROM chunks_fts WHERE document_id = ?",
            (document_id,),
        ).fetchone()[0]
    assert [(row["document_id"], row["page_number"]) for row in chunk_rows] == [
        (document_id, 1),
        (document_id, 2),
        (document_id, 3),
    ]
    assert fts_count == status["chunk_count"]

    results = client.post(
        "/api/search",
        json={"query": "verified budget approval details", "document_ids": [document_id]},
    ).json()["results"]
    assert results
    assert results[0]["source"]["document_id"] == document_id
    assert results[0]["source"]["page"] == 3


def test_existing_document_can_be_reprocessed(client, make_pdf) -> None:
    document_id = upload(
        client,
        make_pdf,
        "reprocess.pdf",
        "This existing PDF contains enough searchable text to rebuild its index.",
    )
    response = client.post(f"/api/documents/{document_id}/reprocess")

    assert response.status_code == 202
    assert response.json() == {
        "document_id": document_id,
        "filename": "reprocess.pdf",
        "status": "queued",
    }
    status = client.get(f"/api/documents/{document_id}/status").json()
    assert status["status"] == "completed"
    assert status["chunk_count"] == 1


def test_cors_allows_configured_react_origin(client) -> None:
    response = client.options(
        "/api/documents",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"


def test_scanned_pdf_without_ocr_is_failed_not_completed(
    client, monkeypatch
) -> None:
    image = Image.new("RGB", (600, 300), "white")
    draw = ImageDraw.Draw(image)
    draw.text(
        (20, 50),
        "Scanned document evidence phrase",
        fill="black",
        font=ImageFont.load_default(size=36),
    )
    image_bytes = io.BytesIO()
    image.save(image_bytes, format="JPEG", quality=70)

    pdf = pymupdf.open()
    page = pdf.new_page(width=600, height=300)
    page.insert_image(page.rect, stream=image_bytes.getvalue())
    pdf_bytes = pdf.tobytes()
    pdf.close()

    monkeypatch.setattr("app.services.documents._ocr_page", lambda page: "")
    document_id = upload(client, lambda *_: pdf_bytes, "scanned.pdf")
    status = client.get(f"/api/documents/{document_id}/status").json()
    assert status["status"] == "failed"
    assert status["page_count"] == 1
    assert status["chunk_count"] == 0
    assert status["error"] and "No extractable text" in status["error"]
    assert client.get(f"/api/documents/{document_id}/summary").status_code == 409


def test_summary_uses_remapped_ai_citation_sources(client, make_pdf, monkeypatch) -> None:
    document_id = upload(
        client,
        make_pdf,
        "cited-summary.pdf",
        "First page reports deployment procedures in detail.",
        "Second page reports secure operation guidelines in detail.",
        "Third page reports quarterly budget allocation in detail.",
    )
    client.app.state.settings = replace(
        client.app.state.settings, ai_api_key="test-only-key"
    )

    async def generate_with_reordered_citations(*args, **kwargs):
        return (
            "Third page reports quarterly budget allocation. [S3]\n"
            "First page reports deployment procedures. [S1]"
        )

    monkeypatch.setattr(
        "app.services.generation.OpenAICompatibleProvider.generate",
        generate_with_reordered_citations,
    )
    response = client.get(f"/api/documents/{document_id}/summary")

    assert response.status_code == 200
    result = response.json()
    assert result["summary_type"] == "ai_generated"
    assert result["claims"][0]["sources"][0]["page"] == 3
    assert result["claims"][1]["sources"][0]["page"] == 1


@pytest.mark.parametrize("error_type", [RuntimeError, httpx.ReadTimeout])
def test_configured_ai_provider_failures_use_extracts(
    client, make_pdf, monkeypatch, error_type
) -> None:
    document_id = upload(
        client,
        make_pdf,
        "ai-report.pdf",
        "The report states that project delivery occurred in October 2026.",
    )
    client.app.state.settings = replace(
        client.app.state.settings, ai_api_key="test-only-key"
    )

    async def fail_provider(*args, **kwargs):
        raise error_type("provider unavailable")

    monkeypatch.setattr(
        "app.services.generation.OpenAICompatibleProvider.generate", fail_provider
    )
    answer = client.post(
        "/api/chat/ask",
        json={"question": "When was project delivery?", "document_ids": [document_id]},
    )
    summary = client.get(f"/api/documents/{document_id}/summary")

    assert answer.status_code == 200
    assert answer.json()["answer_type"] == "extractive_fallback"
    assert "October 2026" in answer.json()["answer"]
    assert answer.json()["sources"][0]["page"] == 1
    assert summary.status_code == 200
    assert summary.json()["summary_type"] == "extractive_fallback"
    assert summary.json()["claims"]
