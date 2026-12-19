"""Aggregated Dashboard API route."""

from fastapi import APIRouter, Depends, Request

from app.dependencies import CurrentUser, get_current_user
from app.rate_limit import limiter
from app.services import dashboard_svc

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard")
@limiter.limit("60/minute")
def get_dashboard(
    request: Request,
    user: CurrentUser = Depends(get_current_user),
) -> dict:
    return {"data": dashboard_svc.load_dashboard(user.id, user.access_token)}
