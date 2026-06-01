"""AutoApply AI — FastAPI Application Entry Point."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, SessionLocal, Base
from app.models import User, Resume, Job, Application, Skill
from app.routers import auth, jobs, resumes, applications, ai, cover_letters, notifications, interviews, admin
from app.services.job_service import seed_jobs
from app.services.job_aggregator import background_scheduler_loop
from app.middleware.logger import RequestLoggerMiddleware
from app.middleware.errors import GlobalExceptionMiddleware
from app.middleware.security import SecurityHeadersMiddleware, XSSProtectionMiddleware
from app.middleware.rate_limit import RateLimitMiddleware
from starlette.middleware.gzip import GZipMiddleware
import asyncio

app = FastAPI(
    title="AutoApply AI",
    description="AI-powered Job Application Automation Platform",
    version="1.0.0",
)

# Register custom middlewares (registered in reverse order of execution)
app.add_middleware(GlobalExceptionMiddleware)
app.add_middleware(RequestLoggerMiddleware)
app.add_middleware(RateLimitMiddleware, requests_per_minute=120)
app.add_middleware(XSSProtectionMiddleware)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(GZipMiddleware, minimum_size=1000)

# CORS — allow frontend dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173", "http://127.0.0.1:3000", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(auth.router)
app.include_router(jobs.router)
app.include_router(resumes.router)
app.include_router(applications.router)
app.include_router(ai.router)
app.include_router(cover_letters.router)
app.include_router(notifications.router)
app.include_router(interviews.router)
app.include_router(admin.router)


from app.utils.auth import hash_password

def add_missing_columns():
    from sqlalchemy import text
    db = SessionLocal()
    
    users_columns = [
        ("is_admin", "BOOLEAN DEFAULT 0"),
        ("is_active", "BOOLEAN DEFAULT 1"),
        ("subscription_tier", "VARCHAR(50) DEFAULT 'free'"),
    ]
    for col, col_type in users_columns:
        try:
            db.execute(text(f"SELECT {col} FROM users LIMIT 1"))
        except Exception:
            db.rollback()
            try:
                db.execute(text(f"ALTER TABLE users ADD COLUMN {col} {col_type}"))
                db.commit()
            except Exception as e:
                db.rollback()
                print(f"Error adding column {col} to users: {e}")

    jobs_columns = [
        ("verification_status", "VARCHAR(50) DEFAULT 'pending'"),
        ("last_verified_at", "DATETIME"),
        ("last_verified", "DATETIME"),
        ("expiry_status", "VARCHAR(50) DEFAULT 'active'"),
        ("verification_score", "FLOAT DEFAULT 100.0"),
        ("source_platform", "VARCHAR(100) DEFAULT 'AutoApply'"),
        ("experience_level", "VARCHAR(50) DEFAULT 'Entry Level'"),
        ("posted_at", "DATETIME"),
        ("embedding", "JSON"),
        ("is_active", "BOOLEAN DEFAULT 1"),
    ]
    for col, col_type in jobs_columns:
        try:
            db.execute(text(f"SELECT {col} FROM jobs LIMIT 1"))
        except Exception:
            db.rollback()
            try:
                db.execute(text(f"ALTER TABLE jobs ADD COLUMN {col} {col_type}"))
                db.commit()
            except Exception as e:
                db.rollback()
                print(f"Error adding column {col}: {e}")
                
    resumes_columns = [
        ("skills", "JSON"),
        ("education", "JSON"),
        ("experience", "JSON"),
        ("embedding", "JSON"),
    ]
    for col, col_type in resumes_columns:
        try:
            db.execute(text(f"SELECT {col} FROM resumes LIMIT 1"))
        except Exception:
            db.rollback()
            try:
                db.execute(text(f"ALTER TABLE resumes ADD COLUMN {col} {col_type}"))
                db.commit()
            except Exception as e:
                db.rollback()
                print(f"Error adding column {col} to resumes: {e}")
    db.close()


@app.on_event("startup")
def on_startup():
    """Seed the database with sample job listings on first run, create default admin account, and start aggregator scheduler."""
    Base.metadata.create_all(bind=engine)
    add_missing_columns()
    db = SessionLocal()
    try:
        seed_jobs(db)
        
        # Seed default administrator user if not exists
        admin_user = db.query(User).filter(User.email == "admin@autoapply.ai").first()
        if not admin_user:
            admin_user = User(
                email="admin@autoapply.ai",
                password_hash=hash_password("adminpassword"),
                full_name="System Administrator",
                is_admin=True,
                is_active=True,
                subscription_tier="pro"
            )
            db.add(admin_user)
            db.commit()
    finally:
        db.close()
    
    # Start periodic background scheduler (sweeps every 30 minutes)
    from app.services.scheduler import start_scheduler
    start_scheduler()


@app.on_event("shutdown")
def on_shutdown():
    from app.services.scheduler import shutdown_scheduler
    shutdown_scheduler()


@app.get("/", tags=["Health"])
def health_check():
    return {"status": "ok", "app": "AutoApply AI", "version": "1.0.0"}


@app.get("/api/health", tags=["Health"])
def api_health():
    return {"status": "ok", "database": "connected", "ai": "ready"}
