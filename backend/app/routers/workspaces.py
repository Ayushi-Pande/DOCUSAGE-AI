from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request

from app.models import WorkspaceCreateRequest
from app.services.workspaces import create_workspace, get_workspace

router = APIRouter(prefix="/api/workspaces", tags=["workspaces"])


def require_workspace(request: Request) -> dict[str, Any]:
    workspace_id = request.headers.get("x-workspace-id", "")
    workspace_key = request.headers.get("x-workspace-key", "")
    workspace = get_workspace(
        request.app.state.settings.database_path, workspace_id, workspace_key
    )
    if workspace is None:
        raise HTTPException(status_code=401, detail="A valid workspace session is required")
    return workspace


@router.post("", status_code=201)
def start_workspace(body: WorkspaceCreateRequest, request: Request) -> dict[str, Any]:
    workspace, workspace_key = create_workspace(
        request.app.state.settings.database_path,
        body.full_name,
        body.mobile_number,
    )
    return {"workspace": workspace, "workspace_key": workspace_key}


@router.get("/me")
def current_workspace(
    workspace: dict[str, Any] = Depends(require_workspace),
) -> dict[str, Any]:
    return {"workspace": workspace}