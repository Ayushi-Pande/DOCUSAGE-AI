from __future__ import annotations

import hashlib
import sqlite3

import pytest

from app.database import initialize_database
from tests.conftest import pdf_upload


def create_workspace(client, full_name="Alex Example", mobile_number="+15551230000"):
    return client.post(
        "/api/workspaces",
        json={"full_name": full_name, "mobile_number": mobile_number},
    )


def test_workspace_creation_always_issues_new_server_identity(client) -> None:
    first = create_workspace(client).json()
    second = create_workspace(client).json()

    assert first["workspace"]["id"] != second["workspace"]["id"]
    assert first["workspace_key"] != second["workspace_key"]
    assert first["workspace"]["mobile_number"] == "+15551230000"
    assert first["workspace"]["id"]


def test_workspace_name_and_mobile_do_not_authenticate(client) -> None:
    created = create_workspace(client).json()["workspace"]

    missing_key = client.get(
        "/api/workspaces/me",
        headers={"X-Workspace-ID": created["id"]},
    )
    phone_as_key = client.get(
        "/api/workspaces/me",
        headers={
            "X-Workspace-ID": created["id"],
            "X-Workspace-Key": created["mobile_number"],
        },
    )

    assert missing_key.status_code == 401
    assert phone_as_key.status_code == 401
    assert client.get("/api/documents", headers={"X-Workspace-ID": ""}).status_code == 401


def test_workspace_key_is_not_stored_in_plaintext(client) -> None:
    result = create_workspace(client).json()
    with sqlite3.connect(client.app.state.settings.database_path) as conn:
        row = conn.execute(
            "SELECT workspace_key_hash FROM workspaces WHERE id = ?",
            (result["workspace"]["id"],),
        ).fetchone()

    assert row[0] == hashlib.sha256(result["workspace_key"].encode()).hexdigest()
    assert row[0] != result["workspace_key"]


def test_documents_and_search_are_isolated_between_workspaces(client, make_pdf) -> None:
    upload = client.post(
        "/api/documents/upload",
        files=pdf_upload(make_pdf("Workspace alpha private cobalt evidence.")),
    )
    assert upload.status_code == 202
    document_id = upload.json()["document_id"]
    other_workspace = create_workspace(client, "Alex Example", "+15551230000").json()
    other_headers = {
        "X-Workspace-ID": other_workspace["workspace"]["id"],
        "X-Workspace-Key": other_workspace["workspace_key"],
    }

    assert client.get("/api/documents", headers=other_headers).json() == {"documents": []}
    assert client.get(
        f"/api/documents/{document_id}/status", headers=other_headers
    ).status_code == 404
    search = client.post(
        "/api/search",
        json={"query": "cobalt evidence"},
        headers=other_headers,
    )
    assert search.status_code == 200
    assert search.json()["results"] == []


def test_existing_documents_are_preserved_in_locked_legacy_scope(tmp_path) -> None:
    database_path = tmp_path / "existing.sqlite3"
    with sqlite3.connect(database_path) as conn:
        conn.execute(
            """CREATE TABLE documents (
                id TEXT PRIMARY KEY, filename TEXT NOT NULL, status TEXT NOT NULL,
                created_at TEXT NOT NULL, updated_at TEXT NOT NULL, error TEXT
            )"""
        )
        conn.execute(
            "INSERT INTO documents VALUES (?, ?, ?, ?, ?, ?)",
            ("existing-id", "existing.pdf", "completed", "2026-01", "2026-01", None),
        )

    initialize_database(database_path)

    with sqlite3.connect(database_path) as conn:
        row = conn.execute(
            "SELECT id, filename, workspace_id FROM documents"
        ).fetchone()
    assert row == ("existing-id", "existing.pdf", "legacy")


@pytest.mark.parametrize("mobile_number", ["123", "phone-number", "+1 123"])
def test_workspace_rejects_invalid_mobile_numbers(client, mobile_number) -> None:
    response = create_workspace(client, mobile_number=mobile_number)

    assert response.status_code == 422