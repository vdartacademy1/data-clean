from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query
from sqlalchemy.orm import Session
from typing import List, Optional
import os, aiofiles, uuid
from app.core.database import get_db
from app.core.deps import get_current_user
from app.core.config import settings
from app.models.user import User
from app.models.dataset import Dataset
from app.schemas.dataset import DatasetResponse, DatasetUpdate
from app.services.data_processor import load_dataset, clean_dataframe, get_column_info

router = APIRouter(prefix="/datasets", tags=["Datasets"])

ALLOWED_TYPES = {"csv": "csv", "xlsx": "xlsx", "xls": "xls", "json": "json"}

@router.post("/upload", response_model=DatasetResponse, status_code=201)
async def upload_dataset(
    file: UploadFile = File(...),
    name: str = Form(...),
    description: Optional[str] = Form(None),
    tags: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    ext = file.filename.rsplit(".", 1)[-1].lower()
    if ext not in ALLOWED_TYPES:
        raise HTTPException(status_code=400, detail=f"Unsupported file type. Allowed: {list(ALLOWED_TYPES.keys())}")

    content = await file.read()
    if len(content) > settings.MAX_UPLOAD_SIZE:
        raise HTTPException(status_code=413, detail="File too large (max 50MB)")

    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    filename = f"{uuid.uuid4().hex}_{file.filename}"
    filepath = os.path.join(settings.UPLOAD_DIR, filename)

    async with aiofiles.open(filepath, "wb") as f:
        await f.write(content)

    try:
        df = load_dataset(filepath, ext)
        _, _ = clean_dataframe(df)
        col_info = get_column_info(df)
        rows, cols = df.shape
    except Exception as e:
        os.remove(filepath)
        raise HTTPException(status_code=422, detail=f"Could not parse file: {str(e)}")

    dataset = Dataset(
        name=name,
        original_filename=file.filename,
        file_path=filepath,
        file_type=ext,
        file_size=round(len(content) / 1024, 2),
        rows=rows,
        columns=cols,
        column_info=col_info,
        description=description,
        tags=tags,
        status="ready",
        owner_id=current_user.id
    )
    db.add(dataset)
    db.commit()
    db.refresh(dataset)
    return dataset

@router.get("/", response_model=List[DatasetResponse])
async def list_datasets(
    skip: int = 0, limit: int = 20,
    search: Optional[str] = Query(None),
    file_type: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    q = db.query(Dataset).filter(Dataset.owner_id == current_user.id)
    if search:
        q = q.filter(Dataset.name.ilike(f"%{search}%") | Dataset.tags.ilike(f"%{search}%"))
    if file_type:
        q = q.filter(Dataset.file_type == file_type)
    return q.order_by(Dataset.created_at.desc()).offset(skip).limit(limit).all()

@router.get("/{dataset_id}", response_model=DatasetResponse)
async def get_dataset(
    dataset_id: int, db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    ds = db.query(Dataset).filter(Dataset.id == dataset_id, Dataset.owner_id == current_user.id).first()
    if not ds:
        raise HTTPException(status_code=404, detail="Dataset not found")
    return ds

@router.get("/{dataset_id}/preview")
async def preview_dataset(
    dataset_id: int, rows: int = 50,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    ds = db.query(Dataset).filter(Dataset.id == dataset_id, Dataset.owner_id == current_user.id).first()
    if not ds:
        raise HTTPException(status_code=404, detail="Dataset not found")
    df = load_dataset(ds.file_path, ds.file_type)
    preview = df.head(rows).fillna("").astype(str)
    return {
        "columns": list(df.columns),
        "data": preview.to_dict(orient="records"),
        "total_rows": len(df)
    }

@router.put("/{dataset_id}", response_model=DatasetResponse)
async def update_dataset(
    dataset_id: int, data: DatasetUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    ds = db.query(Dataset).filter(Dataset.id == dataset_id, Dataset.owner_id == current_user.id).first()
    if not ds:
        raise HTTPException(status_code=404, detail="Dataset not found")
    for field, val in data.model_dump(exclude_none=True).items():
        setattr(ds, field, val)
    db.commit()
    db.refresh(ds)
    return ds

@router.delete("/{dataset_id}")
async def delete_dataset(
    dataset_id: int, db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    ds = db.query(Dataset).filter(Dataset.id == dataset_id, Dataset.owner_id == current_user.id).first()
    if not ds:
        raise HTTPException(status_code=404, detail="Dataset not found")
    if os.path.exists(ds.file_path):
        os.remove(ds.file_path)
    db.delete(ds)
    db.commit()
    return {"message": "Dataset deleted"}
