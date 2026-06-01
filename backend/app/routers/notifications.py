"""User notifications routing using the Notification model with computed fields."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
import datetime
from pydantic import BaseModel

from app.database import get_db
from app.models import User, Notification
from app.schemas import NotificationResponse
from app.utils.auth import get_current_user

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])


@router.get("", response_model=List[NotificationResponse])
def list_notifications(
    limit: int = 20,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Retrieve notifications for the authenticated user ordered by creation date."""
    notifications = (
        db.query(Notification)
        .filter(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc())
        .limit(limit)
        .all()
    )
    
    res = []
    for n in notifications:
        title = "System Notification"
        if n.type == "expiry":
            title = "Job Expired Alert"
        elif n.type == "match":
            title = "New Job Match"
            
        res.append(NotificationResponse(
            id=n.id,
            user_id=n.user_id,
            message=n.message,
            type=n.type,
            is_read=n.is_read,
            created_at=n.created_at,
            title=title
        ))
    return res


@router.post("/{notification_id}/read", response_model=NotificationResponse)
def mark_as_read(
    notification_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Mark a notification as read."""
    notif = (
        db.query(Notification)
        .filter(Notification.id == notification_id, Notification.user_id == user.id)
        .first()
    )
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found")
        
    notif.is_read = True
    db.commit()
    db.refresh(notif)
    
    title = "System Notification"
    if notif.type == "expiry":
        title = "Job Expired Alert"
    elif notif.type == "match":
        title = "New Job Match"
        
    return NotificationResponse(
        id=notif.id,
        user_id=notif.user_id,
        message=notif.message,
        type=notif.type,
        is_read=notif.is_read,
        created_at=notif.created_at,
        title=title
    )


@router.post("/clear", status_code=204)
def clear_notifications(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Clear all notifications for the user."""
    db.query(Notification).filter(Notification.user_id == user.id).delete()
    db.commit()
    return None
