from pydantic import BaseModel
from typing import Optional, Any
from datetime import datetime

class DatasetResponse(BaseModel):
    id: int
    name: str
    original_filename: str
    file_type: str
    file_size: float
    rows: Optional[int]
    columns: Optional[int]
    column_info: Optional[Any]
    description: Optional[str]
    tags: Optional[str]
    status: str
    owner_id: int
    created_at: datetime

    class Config:
        from_attributes = True

class DatasetUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    tags: Optional[str] = None

class AnalysisCreate(BaseModel):
    name: str
    analysis_type: str
    dataset_id: int
    config: Optional[dict] = None

class AnalysisResponse(BaseModel):
    id: int
    name: str
    analysis_type: str
    status: str
    config: Optional[Any]
    results: Optional[Any]
    insights: Optional[str]
    charts: Optional[Any]
    error_message: Optional[str]
    dataset_id: int
    owner_id: int
    created_at: datetime
    completed_at: Optional[datetime]

    class Config:
        from_attributes = True

class ReportResponse(BaseModel):
    id: int
    name: str
    report_type: str
    file_size: Optional[float]
    analysis_id: int
    created_at: datetime

    class Config:
        from_attributes = True
