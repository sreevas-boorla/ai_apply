"""FastAPI Router for AI Mock Interviews."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload
from typing import List

from app.database import get_db
from app.models import User, Resume, InterviewSession, InterviewQuestion
from app.schemas import InterviewSessionCreate, InterviewSessionResponse, InterviewQuestionResponse, InterviewAnswerSubmit
from app.utils.auth import get_current_user
from app.services.ai_service import generate_interview_questions, evaluate_interview_answer

router = APIRouter(prefix="/api/interviews", tags=["AI Interviews"])


@router.post("/sessions", response_model=InterviewSessionResponse, status_code=201)
def create_session(
    data: InterviewSessionCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Start a new AI Mock Interview session and pre-generate questions."""
    # Find primary resume to tailor questions
    primary_resume = db.query(Resume).filter(Resume.user_id == user.id, Resume.is_primary == True).first()
    resume_text = primary_resume.raw_text if primary_resume else ""

    # Generate questions using AI Service
    ai_questions = generate_interview_questions(
        job_title=data.job_title,
        session_type=data.session_type,
        resume_text=resume_text
    )

    if not ai_questions:
        raise HTTPException(
            status_code=500,
            detail="Could not generate mock interview questions. Please try again."
        )

    # Save Session
    session = InterviewSession(
        user_id=user.id,
        job_title=data.job_title,
        session_type=data.session_type
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    # Save Questions
    for q in ai_questions:
        q_record = InterviewQuestion(
            session_id=session.id,
            question_text=q.get("question_text", "Explain your experience in tech."),
            model_answer=q.get("model_answer", "")
        )
        db.add(q_record)
    
    db.commit()
    db.refresh(session)

    # Eagerly load relationship
    session = (
        db.query(InterviewSession)
        .options(joinedload(InterviewSession.questions))
        .filter(InterviewSession.id == session.id)
        .first()
    )
    return session


@router.get("/sessions", response_model=List[InterviewSessionResponse])
def list_sessions(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Retrieve historical mock interview sessions for the logged-in user."""
    return (
        db.query(InterviewSession)
        .options(joinedload(InterviewSession.questions))
        .filter(InterviewSession.user_id == user.id)
        .order_by(InterviewSession.created_at.desc())
        .all()
    )


@router.get("/sessions/{session_id}", response_model=InterviewSessionResponse)
def get_session(
    session_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Fetch details of a single mock interview session."""
    session = (
        db.query(InterviewSession)
        .options(joinedload(InterviewSession.questions))
        .filter(InterviewSession.id == session_id, InterviewSession.user_id == user.id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found")
    return session


@router.post("/questions/{question_id}/answer", response_model=InterviewQuestionResponse)
def answer_question(
    question_id: int,
    data: InterviewAnswerSubmit,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Submit a text answer to an interview question for real-time AI feedback and scoring."""
    question = (
        db.query(InterviewQuestion)
        .join(InterviewSession)
        .filter(InterviewQuestion.id == question_id, InterviewSession.user_id == user.id)
        .first()
    )
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")

    # Evaluate using AI Service
    evaluation = evaluate_interview_answer(
        question_text=question.question_text,
        user_answer=data.user_answer
    )

    # Update database record
    question.user_answer = data.user_answer
    question.score = evaluation.get("score", 7.0)
    question.feedback = evaluation.get("feedback", "Good effort.")
    if evaluation.get("model_answer"):
        question.model_answer = evaluation.get("model_answer")

    db.commit()
    db.refresh(question)
    return question
