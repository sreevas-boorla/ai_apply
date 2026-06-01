"""SQLAlchemy ORM models for the entire application."""
import datetime
from sqlalchemy import Column, Integer, String, Text, Float, Boolean, DateTime, ForeignKey, Enum, JSON
from sqlalchemy.orm import relationship
from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(255), default="")
    phone = Column(String(50), default="")
    linkedin_url = Column(String(500), default="")
    summary = Column(Text, default="")
    is_admin = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)
    subscription_tier = Column(String(50), default="free") # free, pro, enterprise
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    resumes = relationship("Resume", back_populates="user", cascade="all, delete-orphan")
    applications = relationship("Application", back_populates="user", cascade="all, delete-orphan")
    skills = relationship("Skill", back_populates="user", cascade="all, delete-orphan")
    refresh_tokens = relationship("UserRefreshToken", back_populates="user", cascade="all, delete-orphan")
    cover_letters = relationship("CoverLetter", back_populates="user", cascade="all, delete-orphan")
    analytics = relationship("Analytics", back_populates="user", cascade="all, delete-orphan")
    interview_sessions = relationship("InterviewSession", back_populates="user", cascade="all, delete-orphan")
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")


class UserRefreshToken(Base):
    __tablename__ = "user_refresh_tokens"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    token = Column(String(500), unique=True, index=True, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    is_revoked = Column(Boolean, default=False)

    user = relationship("User", back_populates="refresh_tokens")


class Resume(Base):
    __tablename__ = "resumes"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String(255), default="My Resume")
    raw_text = Column(Text, default="")
    file_path = Column(String(500), default="")
    is_primary = Column(Boolean, default=False)
    skills = Column(JSON, nullable=True)      # List of extracted skills
    education = Column(JSON, nullable=True)   # Structured list of schools, degrees, etc.
    experience = Column(JSON, nullable=True)  # Structured list of jobs, companies, etc.
    embedding = Column(JSON, nullable=True)   # Vector embedding of resume text
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="resumes")


class Job(Base):
    __tablename__ = "jobs"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    company = Column(String(255), nullable=False)
    location = Column(String(255), default="")
    salary_min = Column(Integer, default=0)
    salary_max = Column(Integer, default=0)
    job_type = Column(String(50), default="Full-time")        # Full-time, Part-time, Contract
    work_mode = Column(String(50), default="Remote")           # Remote, Onsite, Hybrid
    experience_level = Column(String(50), default="Entry Level")  # Internship, Entry Level, Mid Level, etc.
    description = Column(Text, default="")
    requirements = Column(Text, default="")
    source = Column(String(100), default="AutoApply")          # LinkedIn, Indeed, etc.
    url = Column(String(500), default="")
    posted_at = Column(DateTime, default=datetime.datetime.utcnow)
    is_active = Column(Boolean, default=True)
    verification_status = Column(String(50), default="pending")  # pending, verified, expired
    last_verified_at = Column(DateTime, nullable=True)
    
    last_verified = Column(DateTime, default=datetime.datetime.utcnow)
    expiry_status = Column(String(50), default="active")        # active, expired
    verification_score = Column(Float, default=100.0)
    source_platform = Column(String(100), default="AutoApply")
    embedding = Column(JSON, nullable=True)   # Vector embedding of job text

    applications = relationship("Application", back_populates="job")

    @property
    def fallback_url(self) -> str:
        """Compute the fallback URL (e.g. company's careers domain) if the original URL expires."""
        if not self.url:
            return "https://careers.google.com"
        try:
            import urllib.parse
            parsed = urllib.parse.urlparse(self.url)
            if parsed.scheme and parsed.netloc:
                path_parts = [p for p in parsed.path.split('/') if p]
                if "greenhouse.io" in parsed.netloc and len(path_parts) >= 2:
                    return f"{parsed.scheme}://{parsed.netloc}/{path_parts[0]}"
                elif "lever.co" in parsed.netloc and len(path_parts) >= 1:
                    return f"{parsed.scheme}://{parsed.netloc}/{path_parts[0]}"
                return f"{parsed.scheme}://{parsed.netloc}"
        except Exception:
            pass
        return "https://careers.google.com"


class Application(Base):
    __tablename__ = "applications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    job_id = Column(Integer, ForeignKey("jobs.id"), nullable=False)
    resume_id = Column(Integer, ForeignKey("resumes.id"), nullable=True)
    status = Column(String(50), default="saved")               # saved, applied, interview, rejected, accepted
    cover_letter = Column(Text, default="")
    match_score = Column(Float, default=0.0)
    ats_score = Column(Float, default=0.0)
    optimized_resume_text = Column(Text, default="")
    notes = Column(Text, default="")
    applied_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    user = relationship("User", back_populates="applications")
    job = relationship("Job", back_populates="applications")


class Skill(Base):
    __tablename__ = "skills"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    name = Column(String(100), nullable=False)
    proficiency = Column(String(50), default="intermediate")   # beginner, intermediate, advanced, expert

    user = relationship("User", back_populates="skills")


class CoverLetter(Base):
    __tablename__ = "cover_letters"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    job_id = Column(Integer, ForeignKey("jobs.id"), nullable=True)
    title = Column(String(255), default="Untitled Cover Letter")
    body = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="cover_letters")
    job = relationship("Job")


class Analytics(Base):
    __tablename__ = "analytics"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    event_type = Column(String(100), nullable=False)  # e.g., 'resume_optimized', 'job_saved', 'login'
    payload = Column(JSON, nullable=True)  # Stores event details/metadata as JSON
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="analytics")


class InterviewSession(Base):
    __tablename__ = "interview_sessions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    job_title = Column(String(255), default="General Tech Role")
    session_type = Column(String(50), default="mixed")  # technical, behavioral, mixed
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="interview_sessions")
    questions = relationship("InterviewQuestion", back_populates="session", cascade="all, delete-orphan")


class InterviewQuestion(Base):
    __tablename__ = "interview_questions"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("interview_sessions.id"), nullable=False)
    question_text = Column(Text, nullable=False)
    user_answer = Column(Text, default="")
    feedback = Column(Text, default="")
    score = Column(Float, default=0.0)
    model_answer = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    session = relationship("InterviewSession", back_populates="questions")


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    message = Column(Text, nullable=False)
    type = Column(String(50), default="info")  # expiry, match, info
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="notifications")

