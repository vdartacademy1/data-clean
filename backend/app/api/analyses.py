from fastapi import APIRouter, Depends, HTTPException, Query, BackgroundTasks
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.models.dataset import Dataset
from app.models.analysis import Analysis
from app.schemas.dataset import AnalysisCreate, AnalysisResponse
from app.services.data_processor import load_dataset, clean_dataframe, run_eda, generate_insights
from app.services.ml_service import run_classification, run_regression, run_clustering

router = APIRouter(prefix="/analyses", tags=["Analyses"])

def run_analysis_task(analysis_id: int, db_url: str):
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    engine = create_engine(db_url, connect_args={"check_same_thread": False})
    SessionLocal = sessionmaker(bind=engine)
    db = SessionLocal()
    try:
        analysis = db.query(Analysis).filter(Analysis.id == analysis_id).first()
        if not analysis:
            return
        dataset = db.query(Dataset).filter(Dataset.id == analysis.dataset_id).first()
        df = load_dataset(dataset.file_path, dataset.file_type)
        df, _ = clean_dataframe(df)

        atype = analysis.analysis_type
        config = analysis.config or {}

        if atype == "eda":
            results = run_eda(df)
            insights = generate_insights(df, results)
        elif atype == "classification":
            results = run_classification(df, config)
            insights = f"Classification completed. Accuracy: {results.get('accuracy', 'N/A')}. CV Score: {results.get('cv_mean', 'N/A')} ± {results.get('cv_std', 'N/A')}."
        elif atype == "regression":
            results = run_regression(df, config)
            insights = f"Regression completed. R² Score: {results.get('r2_score', 'N/A')}. RMSE: {results.get('rmse', 'N/A')}."
        elif atype == "clustering":
            results = run_clustering(df, config)
            insights = f"Clustering found {results.get('n_clusters', 'N/A')} clusters. Silhouette Score: {results.get('silhouette_score', 'N/A')}."
        else:
            raise ValueError(f"Unknown analysis type: {atype}")

        analysis.results = results
        analysis.insights = insights
        analysis.status = "completed"
        analysis.completed_at = datetime.utcnow()
    except Exception as e:
        analysis.status = "failed"
        analysis.error_message = str(e)
    finally:
        db.commit()
        db.close()

@router.post("/", response_model=AnalysisResponse, status_code=201)
async def create_analysis(
    data: AnalysisCreate,
    bg: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    ds = db.query(Dataset).filter(Dataset.id == data.dataset_id, Dataset.owner_id == current_user.id).first()
    if not ds:
        raise HTTPException(status_code=404, detail="Dataset not found")

    analysis = Analysis(
        name=data.name,
        analysis_type=data.analysis_type,
        config=data.config,
        status="running",
        dataset_id=data.dataset_id,
        owner_id=current_user.id
    )
    db.add(analysis)
    db.commit()
    db.refresh(analysis)

    from app.core.config import settings
    bg.add_task(run_analysis_task, analysis.id, settings.DATABASE_URL)
    return analysis

@router.get("/", response_model=List[AnalysisResponse])
async def list_analyses(
    skip: int = 0, limit: int = 20,
    search: Optional[str] = Query(None),
    analysis_type: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    dataset_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    q = db.query(Analysis).filter(Analysis.owner_id == current_user.id)
    if search:
        q = q.filter(Analysis.name.ilike(f"%{search}%"))
    if analysis_type:
        q = q.filter(Analysis.analysis_type == analysis_type)
    if status:
        q = q.filter(Analysis.status == status)
    if dataset_id:
        q = q.filter(Analysis.dataset_id == dataset_id)
    return q.order_by(Analysis.created_at.desc()).offset(skip).limit(limit).all()

@router.get("/{analysis_id}", response_model=AnalysisResponse)
async def get_analysis(
    analysis_id: int, db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    a = db.query(Analysis).filter(Analysis.id == analysis_id, Analysis.owner_id == current_user.id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Analysis not found")
    return a

@router.delete("/{analysis_id}")
async def delete_analysis(
    analysis_id: int, db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    a = db.query(Analysis).filter(Analysis.id == analysis_id, Analysis.owner_id == current_user.id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Analysis not found")
    db.delete(a)
    db.commit()
    return {"message": "Analysis deleted"}
