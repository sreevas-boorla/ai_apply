"""Resume upload, listing, and AI optimization routes."""
import os
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.models import User, Resume, Skill
from app.schemas import ResumeResponse, ResumeOptimizeRequest, ResumeOptimizeResponse
from app.utils.auth import get_current_user
from app.services.ai_service import optimize_resume, extract_skills_from_text, parse_resume_text
from app.config import UPLOAD_DIR

router = APIRouter(prefix="/api/resumes", tags=["Resumes"])


def _extract_text(file_path: str) -> str:
    """Extract text from uploaded PDF or DOCX file."""
    ext = os.path.splitext(file_path)[1].lower()
    try:
        if ext == ".pdf":
            from PyPDF2 import PdfReader
            reader = PdfReader(file_path)
            return "\n".join(page.extract_text() or "" for page in reader.pages)
        elif ext in (".docx", ".doc"):
            from docx import Document
            doc = Document(file_path)
            return "\n".join(p.text for p in doc.paragraphs)
        else:
            with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                return f.read()
    except Exception as e:
        return f"[Could not extract text: {str(e)}]"


@router.post("/upload", response_model=ResumeResponse, status_code=201)
async def upload_resume(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Validate file type
    allowed = {".pdf", ".docx", ".doc", ".txt"}
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in allowed:
        raise HTTPException(status_code=400, detail=f"Unsupported file type. Allowed: {allowed}")

    # Max size 5MB (5 * 1024 * 1024 bytes)
    max_size = 5 * 1024 * 1024
    contents = await file.read()
    if len(contents) > max_size:
        raise HTTPException(status_code=400, detail="File size exceeds maximum limit of 5MB")

    # Ensure uploads directory exists
    os.makedirs(UPLOAD_DIR, exist_ok=True)

    # Sanitize filename to prevent directory traversal attacks
    import re
    safe_filename = re.sub(r"[^a-zA-Z0-9_\-\.]", "_", file.filename)
    safe_filename = safe_filename.lstrip("/\\.")
    
    filename = f"user_{user.id}_{safe_filename}"
    path = os.path.join(UPLOAD_DIR, filename)
    with open(path, "wb") as f:
        f.write(contents)

    # Extract raw text
    raw_text = _extract_text(path)
    
    # Parse structured components using AI service
    parsed_data = parse_resume_text(raw_text)
    extracted_skills = parsed_data.get("skills", [])
    extracted_education = parsed_data.get("education", [])
    extracted_experience = parsed_data.get("experience", [])

    # Set as primary if it's the first resume
    is_first = db.query(Resume).filter(Resume.user_id == user.id).count() == 0

    resume = Resume(
        user_id=user.id,
        title=file.filename,
        raw_text=raw_text,
        file_path=path,
        is_primary=is_first,
        skills=extracted_skills,
        education=extracted_education,
        experience=extracted_experience
    )
    db.add(resume)
    db.commit()
    db.refresh(resume)

    # Automatically add new skills to user skills profile
    existing_skills = {s.name.lower() for s in db.query(Skill).filter(Skill.user_id == user.id).all()}
    for skill_name in extracted_skills:
        if skill_name.lower() not in existing_skills:
            new_skill = Skill(user_id=user.id, name=skill_name, proficiency="intermediate")
            db.add(new_skill)
    db.commit()
    db.refresh(resume)
    
    return resume


@router.get("", response_model=List[ResumeResponse])
def list_resumes(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.query(Resume).filter(Resume.user_id == user.id).order_by(Resume.created_at.desc()).all()


@router.get("/{resume_id}", response_model=ResumeResponse)
def get_resume(resume_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    resume = db.query(Resume).filter(Resume.id == resume_id, Resume.user_id == user.id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    return resume


@router.delete("/{resume_id}", status_code=204)
def delete_resume(resume_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    resume = db.query(Resume).filter(Resume.id == resume_id, Resume.user_id == user.id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    if resume.file_path and os.path.exists(resume.file_path):
        os.remove(resume.file_path)
    db.delete(resume)
    db.commit()


@router.post("/optimize", response_model=ResumeOptimizeResponse)
def optimize(data: ResumeOptimizeRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    resume = db.query(Resume).filter(Resume.id == data.resume_id, Resume.user_id == user.id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    result = optimize_resume(resume.raw_text, data.job_description)
    return ResumeOptimizeResponse(
        original_text=resume.raw_text,
        optimized_text=result.get("optimized_text", ""),
        ats_score=result.get("ats_score", 0),
        keyword_matches=result.get("keyword_matches", []),
        missing_keywords=result.get("missing_keywords", []),
        suggestions=result.get("suggestions", []),
    )


@router.patch("/{resume_id}/primary", response_model=ResumeResponse)
def set_primary(resume_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    # Unset all
    db.query(Resume).filter(Resume.user_id == user.id).update({"is_primary": False})
    resume = db.query(Resume).filter(Resume.id == resume_id, Resume.user_id == user.id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    resume.is_primary = True
    db.commit()
    db.refresh(resume)
    return resume
