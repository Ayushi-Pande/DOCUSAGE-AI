from __future__ import annotations

import hashlib
import hmac
import secrets
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from app.database import connection


def _public_workspace(row: Any) -> dict[str, str]:
    return {
        "id": row["id"],
        "full_name": row["full_name"],
        "mobile_number": row["mobile_number"],
        "created_at": row["created_at"],
    }


def create_workspace(
    database_path: Path, full_name: str, mobile_number: str
) -> tuple[dict[str, str], str]:
    workspace_id = str(uuid.uuid4())
    workspace_key = secrets.token_urlsafe(32)
    key_hash = hashlib.sha256(workspace_key.encode("ascii")).hexdigest()
    created_at = datetime.now(timezone.utc).isoformat()
    with connection(database_path) as conn:
        conn.execute(
            """
            INSERT INTO workspaces
                (id, workspace_key_hash, full_name, mobile_number, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (workspace_id, key_hash, full_name, mobile_number, created_at),
        )
        row = conn.execute(
            "SELECT id, full_name, mobile_number, created_at "
            "FROM workspaces WHERE id = ?",
            (workspace_id,),
        ).fetchone()
    return _public_workspace(row), workspace_key


def get_workspace(
    database_path: Path, workspace_id: str, workspace_key: str
) -> dict[str, str] | None:
    if len(workspace_id) > 64 or len(workspace_key) > 128:
        return None
    key_hash = hashlib.sha256(workspace_key.encode("utf-8")).hexdigest()
    with connection(database_path) as conn:
        row = conn.execute(
            "SELECT * FROM workspaces WHERE id = ?", (workspace_id,)
        ).fetchone()
    if row is None or not hmac.compare_digest(row["workspace_key_hash"], key_hash):
        return None
    return _public_workspace(row)