from typing import Any, Dict, List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.deps import get_db, get_current_active_superuser
from app.models.user import User, Organization
from app.models.document import Document
from app.schemas.user import UserResponse, OrganizationResponse
from app.schemas.document import DocumentResponse

router = APIRouter()


# Enforce superuser access for all endpoints in this router
@router.get("/dashboard/stats", response_model=Dict[str, Any])
def read_admin_stats(
    db: Session = Depends(get_db),
    _superuser: User = Depends(get_current_active_superuser)
) -> Any:
    """
    Retrieve system-wide analytics, storage metrics, and resource allocations
    for the DocMind AI SaaS platform.
    """
    try:
        # Relational entity counts
        total_users = db.query(User).count()
        total_orgs = db.query(Organization).count()
        total_docs = db.query(Document).count()
        
        # Calculate total storage size in bytes
        total_storage = db.query(func.sum(Document.size)).scalar() or 0
        
        # Fetch status breakdowns
        processing_status = db.query(
            Document.status, func.count(Document.id)
        ).group_by(Document.status).all()
        
        status_map = {item[0]: item[1] for item in processing_status}

        # Mocked analytics indicators (representing aggregated middleware logs)
        mock_analytics = {
            "api_requests_today": 4205,
            "average_response_time_ms": 115,
            "active_chat_sessions": db.query(Document).count() * 2 + 5,
            "estimated_token_usage_tokens": total_storage // 4  # Average character/token rule
        }

        return {
            "users_count": total_users,
            "organizations_count": total_orgs,
            "documents_count": total_docs,
            "total_storage_bytes": total_storage,
            "processing_status_breakdown": status_map,
            "performance_metrics": mock_analytics
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to load administrative statistics: {str(e)}"
        )


@router.get("/users", response_model=List[UserResponse])
def list_users(
    db: Session = Depends(get_db),
    _superuser: User = Depends(get_current_active_superuser)
) -> Any:
    """
    List all users registered on the platform.
    """
    return db.query(User).order_by(User.created_at.desc()).all()


@router.get("/organizations", response_model=List[OrganizationResponse])
def list_organizations(
    db: Session = Depends(get_db),
    _superuser: User = Depends(get_current_active_superuser)
) -> Any:
    """
    List all organizations registered on the platform.
    """
    return db.query(Organization).order_by(Organization.created_at.desc()).all()


@router.get("/recent-uploads", response_model=List[DocumentResponse])
def list_recent_uploads(
    db: Session = Depends(get_db),
    _superuser: User = Depends(get_current_active_superuser)
) -> Any:
    """
    List the 10 most recently uploaded documents across all tenants.
    """
    return db.query(Document).order_by(Document.created_at.desc()).limit(10).all()
