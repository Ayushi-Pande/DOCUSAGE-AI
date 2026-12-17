from __future__ import annotations

import io
from pathlib import Path

import pymupdf
import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


@pytest.fixture
def client(tmp_path: Path) -> TestClient:
    settings = Settings(
        data_dir=tmp_path / "data",
        max_upload_bytes=2 * 1024 * 1024,
        ocr_min_page_characters=40,
        frontend_origins=(
            "https://docusage-ai.vercel.app",
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ),
        semantic_model=None,
        ai_api_key=None,
        ai_base_url="https://api.openai.com/v1",
        ai_model="test-model",
        log_level="CRITICAL",
    )
    application = create_app(settings)
    with TestClient(application) as test_client:
        response = test_client.post(
            "/api/workspaces",
            json={"full_name": "Test Workspace", "mobile_number": "+15551234567"},
        )
        assert response.status_code == 201
        workspace = response.json()
        test_client.headers.update(
            {
                "X-Workspace-ID": workspace["workspace"]["id"],
                "X-Workspace-Key": workspace["workspace_key"],
            }
        )
        yield test_client


@pytest.fixture
def make_pdf():
    def create(*page_texts: str) -> bytes:
        document = pymupdf.open()
        for text in page_texts:
            page = document.new_page()
            page.insert_text((72, 72), text)
        content = document.tobytes()
        document.close()
        return content

    return create


def pdf_upload(content: bytes, filename: str = "report.pdf") -> dict:
    return {"file": (filename, io.BytesIO(content), "application/pdf")}
