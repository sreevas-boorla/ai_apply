"""AI-powered routes: cover letter, matching, interview prep, ATS scoring."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User, Resume
from app.schemas import (CoverLetterRequest, CoverLetterResponse, MatchScoreRequest,
                         MatchScoreResponse, InterviewPrepRequest, InterviewPrepResponse)
from app.utils.auth import get_current_user
from app.services.ai_service import generate_cover_letter, calculate_match_score, generate_interview_prep

router = APIRouter(prefix="/api/ai", tags=["AI Features"])


@router.post("/cover-letter", response_model=CoverLetterResponse)
def create_cover_letter(data: CoverLetterRequest, _user: User = Depends(get_current_user)):
    letter = generate_cover_letter(data.resume_text, data.job_description, data.company_name, data.job_title)
    return {"cover_letter": letter}


@router.post("/match-score", response_model=MatchScoreResponse)
def get_match_score(data: MatchScoreRequest, _user: User = Depends(get_current_user)):
    result = calculate_match_score(data.resume_text, data.job_description)
    return MatchScoreResponse(
        overall_score=result.get("overall_score", 0),
        skill_matches=result.get("skill_matches", []),
        missing_skills=result.get("missing_skills", []),
        recommendations=result.get("recommendations", []),
    )


@router.post("/interview-prep", response_model=InterviewPrepResponse)
def interview_prep(data: InterviewPrepRequest, _user: User = Depends(get_current_user)):
    questions = generate_interview_prep(data.job_description, data.job_title)
    return {"questions": questions}
