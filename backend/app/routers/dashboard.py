from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from ..database import get_db
from ..schemas import TodayDashboardOut
from ..services.drift_engine import build_today_dashboard

router = APIRouter(tags=["dashboard"])


@router.get("/api/dashboard/today", response_model=TodayDashboardOut)
def get_today_dashboard(
    assignee_id: Optional[int] = Query(default=None),
    context_filter: str = Query(default="all"),
    db: Session = Depends(get_db),
):
    return build_today_dashboard(db, assignee_id=assignee_id, context_filter=context_filter)
