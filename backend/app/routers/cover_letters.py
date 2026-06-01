"""Cover letters API endpoints (generate, CRUD, save, and edit)."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from app.database import get_db
from app.models import User, Resume, Job, CoverLetter
from app.schemas import (
    CoverLetterCreate,
    CoverLetterUpdate,
    CoverLetterDbResponse,
    CoverLetterGenerateRequest
)
from app.utils.auth import get_current_user
from app.services.ai_service import generate_cover_letter

router = APIRouter(prefix="/api/cover-letters", tags=["Cover Letters"])


@router.post("/generate", response_model=CoverLetterDbResponse, status_code=201)
def generate_and_save_cover_letter(
    data: CoverLetterGenerateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Generate a cover letter using AI based on a resume and job listing, then save to DB."""
    # 1. Fetch resume and job from database
    resume = db.query(Resume).filter(Resume.id == data.resume_id, Resume.user_id == user.id).first()
    if not resume:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume not found"
        )
    
    job = db.query(Job).filter(Job.id == data.job_id).first()
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Job position not found"
        )

    # 2. Call OpenAI API / Service layer to generate text
    logger_title = f"{job.title} at {job.company}"
    body = generate_cover_letter(
        resume_text=resume.raw_text,
        job_description=job.description or job.requirements,
        company=job.company,
        title=job.title
    )

    # 3. Save to database
    cover_letter = CoverLetter(
        user_id=user.id,
        job_id=job.id,
        title=f"{data.title} - {logger_title}",
        body=body
    )
    db.add(cover_letter)
    db.commit()
    db.refresh(cover_letter)
    
    return cover_letter


@router.post("", response_model=CoverLetterDbResponse, status_code=201)
def create_cover_letter(
    data: CoverLetterCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Manually save/create a cover letter in the database."""
    # Validate job if provided
    if data.job_id:
        job = db.query(Job).filter(Job.id == data.job_id).first()
        if not job:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Job not found"
            )

    cover_letter = CoverLetter(
        user_id=user.id,
        job_id=data.job_id,
        title=data.title or "Untitled Cover Letter",
        body=data.body
    )
    db.add(cover_letter)
    db.commit()
    db.refresh(cover_letter)
    return cover_letter


@router.get("", response_model=List[CoverLetterDbResponse])
def list_cover_letters(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List all cover letters for the authenticated user."""
    return db.query(CoverLetter).filter(CoverLetter.user_id == user.id).order_by(CoverLetter.created_at.desc()).all()


@router.get("/{cl_id}", response_model=CoverLetterDbResponse)
def get_cover_letter(
    cl_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Retrieve a specific cover letter by ID."""
    cover_letter = db.query(CoverLetter).filter(CoverLetter.id == cl_id, CoverLetter.user_id == user.id).first()
    if not cover_letter:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cover letter not found"
        )
    return cover_letter


@router.put("/{cl_id}", response_model=CoverLetterDbResponse)
def update_cover_letter(
    cl_id: int,
    data: CoverLetterUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update / edit an existing cover letter in the database."""
    cover_letter = db.query(CoverLetter).filter(CoverLetter.id == cl_id, CoverLetter.user_id == user.id).first()
    if not cover_letter:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cover letter not found"
        )
    
    if data.title is not None:
        cover_letter.title = data.title
    if data.body is not None:
        cover_letter.body = data.body
        
    db.commit()
    db.refresh(cover_letter)
    return cover_letter


@router.delete("/{cl_id}", status_code=204)
def delete_cover_letter(
    cl_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete a cover letter."""
    cover_letter = db.query(CoverLetter).filter(CoverLetter.id == cl_id, CoverLetter.user_id == user.id).first()
    if not cover_letter:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cover letter not found"
        )
    db.delete(cover_letter)
    db.commit()
