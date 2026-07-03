from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
import os
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.models.analysis import Analysis
from app.models.dataset import Dataset
from app.models.report import Report
from app.schemas.dataset import ReportResponse
from app.services.report_service import generate_pdf_report, generate_excel_report, generate_csv_report
from app.services.data_processor import load_dataset, clean_dataframe
from typing import List

router = APIRouter(prefix="/reports", tags=["Reports"])

@router.post("/{analysis_id}/generate", response_model=ReportResponse, status_code=201)
async def generate_report(
    analysis_id: int,
    report_type: str = "pdf",
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    analysis = db.query(Analysis).filter(
        Analysis.id == analysis_id, Analysis.owner_id == current_user.id
    ).first()
    if not analysis:
        raise HTTPException(status_code=404, detail="Analysis not found")
    if analysis.status != "completed":
        raise HTTPException(status_code=400, detail="Analysis not completed yet")

    dataset = db.query(Dataset).filter(Dataset.id == analysis.dataset_id).first()
    df, _ = clean_dataframe(load_dataset(dataset.file_path, dataset.file_type))

    if report_type == "pdf":
        filepath = generate_pdf_report(analysis, dataset)
    elif report_type == "excel":
        filepath = generate_excel_report(analysis, dataset, df)
    elif report_type == "csv":
        filepath = generate_csv_report(analysis, df)
    else:
        raise HTTPException(status_code=400, detail="Invalid report type. Use: pdf, excel, csv")

    file_size = round(os.path.getsize(filepath) / 1024, 2)
    report = Report(
        name=f"{analysis.name} - {report_type.upper()} Report",
        report_type=report_type,
        file_path=filepath,
        file_size=file_size,
        analysis_id=analysis_id,
        owner_id=current_user.id
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    return report

@router.get("/", response_model=List[ReportResponse])
async def list_reports(
    skip: int = 0, limit: int = 20,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return db.query(Report).filter(Report.owner_id == current_user.id)\
        .order_by(Report.created_at.desc()).offset(skip).limit(limit).all()

@router.get("/{report_id}/download")
async def download_report(
    report_id: int, db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    report = db.query(Report).filter(Report.id == report_id, Report.owner_id == current_user.id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    if not os.path.exists(report.file_path):
        raise HTTPException(status_code=404, detail="Report file not found")

    media_types = {"pdf": "application/pdf", "excel": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "csv": "text/csv"}
    ext_map = {"pdf": "pdf", "excel": "xlsx", "csv": "csv"}
    return FileResponse(
        path=report.file_path,
        media_type=media_types.get(report.report_type, "application/octet-stream"),
        filename=f"{report.name}.{ext_map.get(report.report_type, 'bin')}"
    )

@router.delete("/{report_id}")
async def delete_report(
    report_id: int, db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    report = db.query(Report).filter(Report.id == report_id, Report.owner_id == current_user.id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    if os.path.exists(report.file_path):
        os.remove(report.file_path)
    db.delete(report)
    db.commit()
    return {"message": "Report deleted"}
