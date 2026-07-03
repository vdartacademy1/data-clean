from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Any, Optional, List
import os

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.models.dataset import Dataset
from app.services.quality_scanner import run_quality_scan
from app.services.cleaning_engine import (
    get_or_create_session, get_session, reset_session,
    apply_operation, get_preview, export_cleaned,
    get_comparison, get_history, undo, redo
)
from app.services.data_processor import load_dataset

router = APIRouter(prefix="/cleaning", tags=["Data Cleaning"])


def _get_ds(dataset_id: int, db: Session, user: User) -> Dataset:
    ds = db.query(Dataset).filter(Dataset.id == dataset_id, Dataset.owner_id == user.id).first()
    if not ds:
        raise HTTPException(status_code=404, detail="Dataset not found")
    return ds


# ── Quality scan ────────────────────────────────────────────────────────────
@router.get("/{dataset_id}/scan")
async def quality_scan(
    dataset_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    ds = _get_ds(dataset_id, db, current_user)
    df = load_dataset(ds.file_path, ds.file_type)
    return run_quality_scan(df)


# ── Session management ──────────────────────────────────────────────────────
@router.post("/{dataset_id}/session")
async def create_session(
    dataset_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    ds = _get_ds(dataset_id, db, current_user)
    sid = get_or_create_session(dataset_id, ds.file_path, ds.file_type)
    return {"session_id": sid}


@router.delete("/{dataset_id}/session")
async def delete_session(
    dataset_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    ds = _get_ds(dataset_id, db, current_user)
    sid = get_or_create_session(dataset_id, ds.file_path, ds.file_type)
    reset_session(sid)
    return {"message": "Session reset to original dataset"}


# ── Apply operation ─────────────────────────────────────────────────────────
class OperationRequest(BaseModel):
    session_id: str
    operation: str
    params: Optional[dict] = {}


@router.post("/{dataset_id}/apply")
async def apply_cleaning_operation(
    dataset_id: int,
    body: OperationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    _get_ds(dataset_id, db, current_user)
    s = get_session(body.session_id)
    if not s or s['dataset_id'] != dataset_id:
        raise HTTPException(status_code=400, detail="Invalid session")
    try:
        result = apply_operation(body.session_id, body.operation, body.params or {})
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


# ── Undo / Redo ─────────────────────────────────────────────────────────────
@router.post("/{dataset_id}/undo")
async def undo_operation(
    dataset_id: int, session_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    _get_ds(dataset_id, db, current_user)
    ok = undo(session_id)
    if not ok:
        raise HTTPException(status_code=400, detail="Nothing to undo")
    return {"message": "Undo successful"}


@router.post("/{dataset_id}/redo")
async def redo_operation(
    dataset_id: int, session_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    _get_ds(dataset_id, db, current_user)
    ok = redo(session_id)
    if not ok:
        raise HTTPException(status_code=400, detail="Nothing to redo")
    return {"message": "Redo successful"}


# ── Preview ─────────────────────────────────────────────────────────────────
@router.get("/{dataset_id}/preview")
async def preview(
    dataset_id: int, session_id: str,
    page: int = 1, page_size: int = 100,
    search: str = '', sort_col: str = '', sort_asc: bool = True,
    highlight: str = '',
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    _get_ds(dataset_id, db, current_user)
    s = get_session(session_id)
    if not s or s['dataset_id'] != dataset_id:
        raise HTTPException(status_code=400, detail="Invalid session")
    hl = [x for x in highlight.split(',') if x] if highlight else []
    try:
        return get_preview(session_id, page, page_size, search, sort_col, sort_asc, hl)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


# ── History ─────────────────────────────────────────────────────────────────
@router.get("/{dataset_id}/history")
async def history(
    dataset_id: int, session_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    _get_ds(dataset_id, db, current_user)
    return get_history(session_id)


# ── Comparison ──────────────────────────────────────────────────────────────
@router.get("/{dataset_id}/comparison")
async def comparison(
    dataset_id: int, session_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    _get_ds(dataset_id, db, current_user)
    s = get_session(session_id)
    if not s or s['dataset_id'] != dataset_id:
        raise HTTPException(status_code=400, detail="Invalid session")
    return get_comparison(session_id)


# ── Export ──────────────────────────────────────────────────────────────────
@router.get("/{dataset_id}/export")
async def export(
    dataset_id: int, session_id: str, fmt: str = "csv",
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    _get_ds(dataset_id, db, current_user)
    s = get_session(session_id)
    if not s or s['dataset_id'] != dataset_id:
        raise HTTPException(status_code=400, detail="Invalid session")
    try:
        path = export_cleaned(session_id, fmt)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    media = "text/csv" if fmt == "csv" else "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    ext   = "csv" if fmt == "csv" else "xlsx"
    return FileResponse(path=path, media_type=media, filename=f"cleaned_dataset.{ext}")
