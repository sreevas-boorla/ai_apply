"""Matching engine logic for calculating resume-job match scores and ranking recommendations."""
import logging
from typing import List, Dict, Any
from sqlalchemy.orm import Session
from app.models import Resume, Job, Application
from app.services.embedding_service import get_embedding, calculate_similarity

logger = logging.getLogger("autoapply.matching_service")


def get_resume_embedding(db: Session, resume: Resume) -> List[float]:
    """Retrieve or generate vector embedding for a resume."""
    if resume.embedding:
        return resume.embedding
    
    # Generate and cache in DB
    logger.info(f"Generating vector embedding cache for Resume ID: {resume.id}")
    emb = get_embedding(resume.raw_text)
    resume.embedding = emb
    db.commit()
    return emb


def get_job_embedding(db: Session, job: Job) -> List[float]:
    """Retrieve or generate vector embedding for a job."""
    if job.embedding:
        return job.embedding
    
    # Generate and cache in DB
    logger.info(f"Generating vector embedding cache for Job ID: {job.id}")
    # Combine title, description and requirements for rich context
    job_content = f"Title: {job.title}\nCompany: {job.company}\nDescription: {job.description}\nRequirements: {job.requirements}"
    emb = get_embedding(job_content)
    job.embedding = emb
    db.commit()
    return emb


def match_resume_to_job(db: Session, resume: Resume, job: Job) -> float:
    """Calculate semantic similarity and normalize into a user-friendly match percentage (0.0 to 100.0)."""
    emb_res = get_resume_embedding(db, resume)
    emb_job = get_job_embedding(db, job)
    
    similarity = calculate_similarity(emb_res, emb_job)
    
    # Normalize similarity score to percentage
    # In text-embeddings, similarity values usually cluster in the 0.2 - 0.8 range.
    # Map 0.1 - 0.7 to 30.0% - 95.0% range.
    if similarity <= 0.1:
        match_percentage = max(10.0, similarity * 100.0)
    else:
        # Linear projection: 0.1 -> 30.0, 0.7 -> 95.0
        match_percentage = 30.0 + ((similarity - 0.1) / 0.6) * 65.0
        
    return min(100.0, round(match_percentage, 1))


def get_recommended_jobs(db: Session, user_id: int, limit: int = 15) -> List[Dict[str, Any]]:
    """Recommend and rank best matching jobs for the user based on their primary resume."""
    # 1. Fetch primary resume
    primary_resume = db.query(Resume).filter(
        Resume.user_id == user_id,
        Resume.is_primary == True
    ).first()
    
    # Fallback to any resume if no primary exists
    if not primary_resume:
        primary_resume = db.query(Resume).filter(Resume.user_id == user_id).first()
        
    if not primary_resume:
        logger.warning(f"No resume found for user ID: {user_id}. Unable to compute match scores.")
        return []

    # 2. Fetch all active jobs
    active_jobs = db.query(Job).filter(Job.is_active == True).all()
    recommendations = []

    for job in active_jobs:
        # Calculate score
        score = match_resume_to_job(db, primary_resume, job)
        
        # 3. Save/Update match score in applications table if a record exists
        app_record = db.query(Application).filter(
            Application.user_id == user_id,
            Application.job_id == job.id
        ).first()
        
        if app_record:
            app_record.match_score = score
            app_record.resume_id = primary_resume.id
            db.commit()

        from app.services.currency_service import enrich_job_currency
        enrich_job_currency(job)
        job.easy_apply = any(domain in (job.url or "").lower() for domain in ["greenhouse.io", "lever.co", "wellfound.com", "swiggy", "stripe"]) or job.source in ["Greenhouse", "Lever", "Wellfound"]

        recommendations.append({
            "job": job,
            "match_score": score,
            "resume_id": primary_resume.id
        })

    # Sort recommendations by highest score first
    recommendations.sort(key=lambda x: x["match_score"], reverse=True)
    return recommendations[:limit]
