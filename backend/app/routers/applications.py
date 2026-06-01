"""Application tracking routes."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from typing import List
from app.database import get_db
from app.models import User, Application, Job, Resume
from app.schemas import ApplicationCreate, ApplicationResponse, ApplicationUpdate
from app.utils.auth import get_current_user
from app.services.ai_service import calculate_match_score
from app.config import UPLOAD_DIR

router = APIRouter(prefix="/api/applications", tags=["Applications"])


@router.post("", response_model=ApplicationResponse, status_code=201)
def create_application(
    data: ApplicationCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    job = db.query(Job).filter(Job.id == data.job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    # Check for duplicate
    existing = db.query(Application).filter(
        Application.user_id == user.id, Application.job_id == data.job_id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Already applied to this job")

    # Calculate match score if resume available
    match_score = 0.0
    if data.resume_id:
        resume = db.query(Resume).filter(Resume.id == data.resume_id, Resume.user_id == user.id).first()
        if resume and resume.raw_text:
            result = calculate_match_score(resume.raw_text, job.description + "\n" + job.requirements)
            match_score = result.get("overall_score", 0)

    app = Application(
        user_id=user.id, job_id=data.job_id, resume_id=data.resume_id,
        cover_letter=data.cover_letter, notes=data.notes,
        match_score=match_score, status=data.status or "saved",
    )
    db.add(app)
    db.commit()
    db.refresh(app)
    # Eagerly load job
    app = db.query(Application).options(joinedload(Application.job)).filter(Application.id == app.id).first()
    return app


@router.get("", response_model=List[ApplicationResponse])
def list_applications(
    status: str = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Application).options(joinedload(Application.job)).filter(Application.user_id == user.id)
    if status:
        q = q.filter(Application.status == status)
    return q.order_by(Application.applied_at.desc()).all()


@router.patch("/{app_id}", response_model=ApplicationResponse)
def update_application(
    app_id: int, data: ApplicationUpdate,
    user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    app = db.query(Application).filter(Application.id == app_id, Application.user_id == user.id).first()
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(app, field, value)
    db.commit()
    db.refresh(app)
    app = db.query(Application).options(joinedload(Application.job)).filter(Application.id == app.id).first()
    return app


@router.delete("/{app_id}", status_code=204)
def delete_application(app_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    app = db.query(Application).filter(Application.id == app_id, Application.user_id == user.id).first()
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    db.delete(app)
    db.commit()


@router.get("/stats")
def get_stats(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Return application statistics for the dashboard."""
    apps = db.query(Application).filter(Application.user_id == user.id).all()
    stats = {"total": len(apps), "saved": 0, "applied": 0, "interview": 0, "rejected": 0, "accepted": 0, "avg_match": 0}
    scores = []
    for a in apps:
        stats[a.status] = stats.get(a.status, 0) + 1
        if a.match_score > 0:
            scores.append(a.match_score)
    stats["avg_match"] = round(sum(scores)/len(scores), 1) if scores else 0
    return stats


# ── Browser Automation Endpoints ─────────────────────────────────────────────
from fastapi import BackgroundTasks
from fastapi.responses import FileResponse
import os
from app.services.automation_service import autofill_and_apply_workflow

@router.post("/auto-apply", response_model=ApplicationResponse, status_code=201)
def auto_apply_job(
    data: ApplicationCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Save a job application and log it in history as applied (manual click mode)."""
    # Find or create application
    app = db.query(Application).filter(
        Application.user_id == user.id, Application.job_id == data.job_id
    ).first()

    if not app:
        job = db.query(Job).filter(Job.id == data.job_id).first()
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")

        match_score = 0.0
        if data.resume_id:
            resume = db.query(Resume).filter(Resume.id == data.resume_id, Resume.user_id == user.id).first()
            if resume and resume.raw_text:
                result = calculate_match_score(resume.raw_text, job.description + "\n" + job.requirements)
                match_score = result.get("overall_score", 0)

        app = Application(
            user_id=user.id, job_id=data.job_id, resume_id=data.resume_id,
            cover_letter=data.cover_letter, notes="Applied via direct portal link",
            match_score=match_score, status="applied"
        )
        db.add(app)
        db.commit()
        db.refresh(app)
    else:
        app.status = "applied"
        app.notes = "Applied via direct portal link"
        db.commit()
        db.refresh(app)

    # Reload with joined load of Job
    app = db.query(Application).options(joinedload(Application.job)).filter(Application.id == app.id).first()
    return app


@router.post("/{app_id}/autofill")
def trigger_autofill(
    app_id: int,
    background_tasks: BackgroundTasks,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Trigger background Playwright autofill process for a job application."""
    app = db.query(Application).filter(Application.id == app_id, Application.user_id == user.id).first()
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    
    if app.status in ["filling", "pending_approval", "submitting"]:
        raise HTTPException(status_code=400, detail=f"Automation already running or pending approval. Current status: {app.status}")

    # Queue background automation execution
    background_tasks.add_task(autofill_and_apply_workflow, db, app_id)
    return {"status": "started", "message": "Playwright autofill thread dispatched."}


@router.post("/{app_id}/approve")
def approve_submission(
    app_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Approve application submission. The running automation thread will capture this and submit."""
    app = db.query(Application).filter(Application.id == app_id, Application.user_id == user.id).first()
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    
    if app.status != "pending_approval":
        raise HTTPException(status_code=400, detail="Application is not pending approval.")

    app.status = "approved"
    app.notes = "Approved by applicant. Submitting forms..."
    db.commit()
    return {"status": "approved", "message": "Submission approved. Resuming automation execution."}


@router.post("/{app_id}/reject")
def reject_submission(
    app_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Reject/Cancel the autofilled draft. The automation thread will cancel."""
    app = db.query(Application).filter(Application.id == app_id, Application.user_id == user.id).first()
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    
    if app.status != "pending_approval":
        raise HTTPException(status_code=400, detail="Application is not pending approval.")

    app.status = "rejected"
    app.notes = "Form submission rejected by user."
    db.commit()
    return {"status": "rejected", "message": "Submission rejected."}


@router.get("/{app_id}/screenshot")
def get_application_screenshot(
    app_id: int,
    stage: str = "draft",  # 'draft' or 'success'
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Retrieve screenshot image captured by Playwright during form filling/submission."""
    app = db.query(Application).filter(Application.id == app_id, Application.user_id == user.id).first()
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    
    filename = f"app_{app_id}_draft.png" if stage == "draft" else f"app_{app_id}_success.png"
    filepath = os.path.join(UPLOAD_DIR, "screenshots", filename)
    
    if not os.path.exists(filepath):
        raise HTTPException(
            status_code=404, 
            detail=f"Screenshot not found for stage: {stage}. Ensure automation was run."
        )
        
    return FileResponse(filepath, media_type="image/png")
