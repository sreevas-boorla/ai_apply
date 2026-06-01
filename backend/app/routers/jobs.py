"""Job listing routes with filtering."""
import asyncio
import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database import get_db
from app.models import Job
from app.schemas import JobResponse, JobRecommendationResponse
from app.services.job_service import filter_jobs
from app.services.job_aggregator import run_aggregation
from app.services.matching_service import get_recommended_jobs
from app.utils.auth import get_current_user
from app.services.validation_service import verify_job_url_http, verify_job_url_http_detailed

router = APIRouter(prefix="/api/jobs", tags=["Jobs"])


@router.get("", response_model=List[JobResponse])
async def list_jobs(
    role: Optional[str] = None,
    location: Optional[str] = None,
    work_mode: Optional[str] = None,
    min_salary: Optional[int] = None,
    skills: Optional[str] = None,
    experience_level: Optional[str] = None,
    date_posted: Optional[str] = None,
    sort_by: Optional[str] = "latest",
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
    user = Depends(get_current_user),
):
    jobs_list = filter_jobs(
        db,
        role=role,
        location=location,
        work_mode=work_mode,
        min_salary=min_salary,
        skills=skills,
        experience_level=experience_level,
        date_posted=date_posted,
        sort_by=sort_by,
        skip=skip,
        limit=limit,
        user_id=user.id
    )
    
    # Real-time URL validation check for pending/outdated jobs
    now = datetime.datetime.utcnow()
    jobs_to_verify = []
    for job in jobs_list:
        needs_verify = False
        if not getattr(job, "verification_status", None) or job.verification_status == "pending":
            needs_verify = True
        elif not getattr(job, "last_verified_at", None):
            needs_verify = True
        elif (now - job.last_verified_at).total_seconds() > 7200:  # 2 hours freshness TTL
            needs_verify = True
            
        if needs_verify:
            jobs_to_verify.append(job)
            
    if jobs_to_verify:
        async def verify_single(j):
            status, score = await verify_job_url_http_detailed(j.url, j.company)
            j.verification_status = status
            j.expiry_status = "expired" if status == "expired" else "active"
            j.last_verified_at = datetime.datetime.utcnow()
            j.last_verified = datetime.datetime.utcnow()
            j.verification_score = score
            if status == "expired":
                j.is_active = False
                
        await asyncio.gather(*(verify_single(job) for job in jobs_to_verify), return_exceptions=True)
        db.commit()
        
    return [job for job in jobs_list if job.is_active and job.expiry_status != "expired"]


@router.post("/trigger-aggregation", status_code=200)
def trigger_aggregation(
    db: Session = Depends(get_db),
    _user = Depends(get_current_user)
):
    """Trigger the job aggregator on-demand to fetch from LinkedIn, Indeed, Wellfound, Lever, and Greenhouse."""
    try:
        results = run_aggregation(db)
        return {"status": "success", "results": results}
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Aggregation sweep failed: {str(e)}"
        )


@router.get("/recommendations", response_model=List[JobRecommendationResponse])
def recommend_jobs(
    limit: int = 10,
    db: Session = Depends(get_db),
    user = Depends(get_current_user)
):
    """Retrieve semantic job recommendations for the authenticated user based on their resume profile."""
    try:
        recommendations = get_recommended_jobs(db, user.id, limit=limit)
        return recommendations
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate recommendations: {str(e)}"
        )


@router.get("/{job_id}", response_model=JobResponse)
async def get_job(job_id: int, db: Session = Depends(get_db), _user = Depends(get_current_user)):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
        
    # Perform active check
    status, score = await verify_job_url_http_detailed(job.url, job.company)
    job.verification_status = status
    job.expiry_status = "expired" if status == "expired" else "active"
    job.last_verified_at = datetime.datetime.utcnow()
    job.last_verified = datetime.datetime.utcnow()
    job.verification_score = score
    if status == "expired":
        job.is_active = False
    db.commit()
    
    from app.services.currency_service import enrich_job_currency
    enrich_job_currency(job)
    job.easy_apply = any(domain in (job.url or "").lower() for domain in ["greenhouse.io", "lever.co", "wellfound.com", "swiggy", "stripe"]) or job.source in ["Greenhouse", "Lever", "Wellfound"]
    return job
