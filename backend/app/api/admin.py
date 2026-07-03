from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.deps import get_admin_user
from app.models.user import User
from app.models.dataset import Dataset
from app.models.analysis import Analysis
from app.models.report import Report

router = APIRouter(prefix="/admin", tags=["Admin"])

@router.get("/stats")
async def get_admin_stats(db: Session = Depends(get_db), _: User = Depends(get_admin_user)):
    return {
        "total_users": db.query(User).count(),
        "active_users": db.query(User).filter(User.is_active == True).count(),
        "verified_users": db.query(User).filter(User.is_verified == True).count(),
        "total_datasets": db.query(Dataset).count(),
        "total_analyses": db.query(Analysis).count(),
        "completed_analyses": db.query(Analysis).filter(Analysis.status == "completed").count(),
        "failed_analyses": db.query(Analysis).filter(Analysis.status == "failed").count(),
        "total_reports": db.query(Report).count(),
    }

@router.get("/recent-activity")
async def get_recent_activity(db: Session = Depends(get_db), _: User = Depends(get_admin_user)):
    analyses = db.query(Analysis).order_by(Analysis.created_at.desc()).limit(10).all()
    return [{"id": a.id, "name": a.name, "type": a.analysis_type,
             "status": a.status, "owner_id": a.owner_id,
             "created_at": str(a.created_at)} for a in analyses]
