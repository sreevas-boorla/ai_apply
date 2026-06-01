"""Pydantic schemas for request/response validation."""
from pydantic import BaseModel, EmailStr
from typing import Optional, List, Dict, Any
from datetime import datetime


# ── Auth ──────────────────────────────────────────────────────────────────────
class UserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str = ""

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: int
    email: str
    full_name: str
    phone: str
    linkedin_url: str
    summary: str
    is_admin: bool
    is_active: bool
    subscription_tier: str
    created_at: datetime
    class Config:
        from_attributes = True

class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    linkedin_url: Optional[str] = None
    summary: Optional[str] = None

class Token(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"

class RefreshTokenRequest(BaseModel):
    refresh_token: str


# ── Resume ────────────────────────────────────────────────────────────────────
class ResumeResponse(BaseModel):
    id: int
    user_id: int
    title: str
    raw_text: str
    file_path: str
    is_primary: bool
    skills: Optional[List[str]] = None
    education: Optional[List[Dict[str, Any]]] = None
    experience: Optional[List[Dict[str, Any]]] = None
    created_at: datetime
    class Config:
        from_attributes = True

class ResumeOptimizeRequest(BaseModel):
    resume_id: int
    job_description: str

class ResumeOptimizeResponse(BaseModel):
    original_text: str
    optimized_text: str
    ats_score: float
    keyword_matches: List[str]
    missing_keywords: List[str]
    suggestions: List[str]


# ── Job ───────────────────────────────────────────────────────────────────────
class JobResponse(BaseModel):
    id: int
    title: str
    company: str
    location: str
    salary_min: int
    salary_max: int
    job_type: str
    work_mode: str
    experience_level: str
    description: str
    requirements: str
    source: str
    url: str
    posted_at: datetime
    is_active: bool
    match_score: Optional[float] = None
    converted_salary_min: Optional[int] = None
    converted_salary_max: Optional[int] = None
    original_currency: Optional[str] = "USD"
    converted_currency: Optional[str] = "INR"
    easy_apply: Optional[bool] = False
    verification_status: Optional[str] = "pending"
    last_verified_at: Optional[datetime] = None
    fallback_url: Optional[str] = None
    class Config:
        from_attributes = True


class JobFilter(BaseModel):
    role: Optional[str] = None
    location: Optional[str] = None
    work_mode: Optional[str] = None
    min_salary: Optional[int] = None
    skills: Optional[str] = None
    experience_level: Optional[str] = None



# ── Application ───────────────────────────────────────────────────────────────
class ApplicationCreate(BaseModel):
    job_id: int
    resume_id: Optional[int] = None
    cover_letter: str = ""
    notes: str = ""
    status: Optional[str] = "saved"

class ApplicationResponse(BaseModel):
    id: int
    user_id: int
    job_id: int
    resume_id: Optional[int]
    status: str
    cover_letter: str
    match_score: float
    ats_score: float
    notes: str
    applied_at: datetime
    updated_at: datetime
    job: Optional[JobResponse] = None
    class Config:
        from_attributes = True

class ApplicationUpdate(BaseModel):
    status: Optional[str] = None
    cover_letter: Optional[str] = None
    notes: Optional[str] = None


class NotificationResponse(BaseModel):
    id: int
    user_id: int
    message: str
    type: str
    is_read: bool
    created_at: datetime
    title: Optional[str] = None
    class Config:
        from_attributes = True


# ── AI ────────────────────────────────────────────────────────────────────────
class CoverLetterRequest(BaseModel):
    job_description: str
    resume_text: str
    company_name: str = ""
    job_title: str = ""

class CoverLetterResponse(BaseModel):
    cover_letter: str

class MatchScoreRequest(BaseModel):
    resume_text: str
    job_description: str

class MatchScoreResponse(BaseModel):
    overall_score: float
    skill_matches: List[str]
    missing_skills: List[str]
    recommendations: List[str]

class InterviewPrepRequest(BaseModel):
    job_description: str
    job_title: str = ""

class InterviewPrepResponse(BaseModel):
    questions: List[dict]

class SkillCreate(BaseModel):
    name: str
    proficiency: str = "intermediate"

class SkillResponse(BaseModel):
    id: int
    name: str
    proficiency: str
    class Config:
        from_attributes = True


# ── Cover Letters Database Schemas ───────────────────────────────────────────
class CoverLetterCreate(BaseModel):
    title: Optional[str] = "My Cover Letter"
    body: str
    job_id: Optional[int] = None

class CoverLetterUpdate(BaseModel):
    title: Optional[str] = None
    body: Optional[str] = None

class CoverLetterDbResponse(BaseModel):
    id: int
    user_id: int
    job_id: Optional[int] = None
    title: str
    body: str
    created_at: datetime

    class Config:
        from_attributes = True

class CoverLetterGenerateRequest(BaseModel):
    resume_id: int
    job_id: int
    title: Optional[str] = "Cover Letter"


class JobRecommendationResponse(BaseModel):
    job: JobResponse
    match_score: float
    resume_id: int


# ── Interview Prep Database Schemas ───────────────────────────────────────────
class InterviewQuestionResponse(BaseModel):
    id: int
    session_id: int
    question_text: str
    user_answer: str
    feedback: str
    score: float
    model_answer: str
    created_at: datetime
    class Config:
        from_attributes = True


class InterviewSessionResponse(BaseModel):
    id: int
    user_id: int
    job_title: str
    session_type: str
    created_at: datetime
    questions: List[InterviewQuestionResponse] = []
    class Config:
        from_attributes = True


class InterviewSessionCreate(BaseModel):
    job_title: str
    session_type: str  # technical, behavioral, mixed


class InterviewAnswerSubmit(BaseModel):
    user_answer: str
