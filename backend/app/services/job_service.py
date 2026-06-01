"""Job aggregator service with realistic seed data and filtering."""
import datetime
import random
from typing import List, Optional
from sqlalchemy.orm import Session
from app.models import Job

# Realistic seed job data for demo
SEED_JOBS = [
    {
        "title": "Software Engineer (Internship)",
        "company": "Stripe",
        "location": "Remote",
        "salary_min": 120000,
        "salary_max": 160000,
        "job_type": "Internship",
        "work_mode": "Remote",
        "source": "Greenhouse",
        "description": "Join the core billing systems team at Stripe. Help build scalable API infrastructure processing millions of requests daily.",
        "requirements": "Proficiency in Ruby, Python, or Java. Solid computer science fundamentals.",
        "url": "https://boards.greenhouse.io/stripe"
    },
    {
        "title": "Frontend Engineer (Entry Level)",
        "company": "Vercel",
        "location": "Remote",
        "salary_min": 130000,
        "salary_max": 170000,
        "job_type": "Full-time",
        "work_mode": "Remote",
        "source": "Lever",
        "description": "Work on the Vercel dashboard and developer workflow. Build beautiful, high-performance web experiences using Next.js and React.",
        "requirements": "Strong fundamentals in JavaScript/TypeScript, React, Next.js, and CSS/Tailwind.",
        "url": "https://jobs.lever.co/vercel"
    },
    {
        "title": "Graduate Engineer Trainee",
        "company": "Swiggy",
        "location": "Bengaluru, India",
        "salary_min": 600000,
        "salary_max": 900000,
        "job_type": "Full-time",
        "work_mode": "Onsite",
        "source": "LinkedIn",
        "description": "Develop and maintain logistics automation pipelines. Work on microservices using Java/Go.",
        "requirements": "Strong foundation in data structures, algorithms, and SQL databases.",
        "url": "https://www.swiggy.com/careers/"
    },
    {
        "title": "Associate Developer (Fresher)",
        "company": "Razorpay",
        "location": "Bengaluru, India",
        "salary_min": 700000,
        "salary_max": 1000000,
        "job_type": "Full-time",
        "work_mode": "Hybrid",
        "source": "Wellfound",
        "description": "Build high-performance core payment checkouts and API layers serving thousands of Indian merchants.",
        "requirements": "Proficiency in JavaScript/TypeScript or Python, basic projects in web development.",
        "url": "https://razorpay.com/jobs/"
    },
    {
        "title": "Software Developer (Fresher)",
        "company": "Zoho",
        "location": "Chennai, India",
        "salary_min": 500000,
        "salary_max": 800000,
        "job_type": "Full-time",
        "work_mode": "Onsite",
        "source": "LinkedIn",
        "description": "Design and build web application features for Zoho products. Manage scalability and clean code implementation.",
        "requirements": "Excellent problem solving, knowledge of Java/C++/C# and web backend fundamentals.",
        "url": "https://www.zoho.com/careers/"
    },
    {
        "title": "Software Engineer (Fresher)",
        "company": "Freshworks",
        "location": "Chennai, India",
        "salary_min": 650000,
        "salary_max": 950000,
        "job_type": "Full-time",
        "work_mode": "Hybrid",
        "source": "LinkedIn",
        "description": "Develop multi-tenant SaaS features for customer service desk pipelines using modern frontend frameworks and Ruby/Node.js.",
        "requirements": "Understanding of cloud computing, REST APIs, and basic SQL/NoSQL systems.",
        "url": "https://www.freshworks.com/careers/"
    },
    {
        "title": "Software Engineer (Entry Level)",
        "company": "Reddit",
        "location": "Remote",
        "salary_min": 115000,
        "salary_max": 155000,
        "job_type": "Full-time",
        "work_mode": "Remote",
        "source": "Greenhouse",
        "description": "Build communities and services serving hundreds of millions of active Reddit users worldwide.",
        "requirements": "Solid CS foundations, understanding of distributed systems, and Go or Python proficiency.",
        "url": "https://boards.greenhouse.io/reddit"
    },
    {
        "title": "Full Stack Engineer (Fresher)",
        "company": "GitLab",
        "location": "Remote",
        "salary_min": 110000,
        "salary_max": 150000,
        "job_type": "Full-time",
        "work_mode": "Remote",
        "source": "Greenhouse",
        "description": "Contribute to GitLab's open core devops platform. Write features spanning backend services and frontend interfaces.",
        "requirements": "Proficiency in Ruby on Rails or Vue.js, interest in open source contribution.",
        "url": "https://boards.greenhouse.io/gitlab"
    },
    {
        "title": "Systems Engineer (Entry Level)",
        "company": "Cloudflare",
        "location": "Remote",
        "salary_min": 125000,
        "salary_max": 165000,
        "job_type": "Full-time",
        "work_mode": "Remote",
        "source": "Greenhouse",
        "description": "Scale and secure internet traffic at the edge. Help implement routing protocols and high-throughput networking pipelines.",
        "requirements": "Knowledge of systems programming (Rust, Go, or C++), operating systems, and TCP/IP networking.",
        "url": "https://boards.greenhouse.io/cloudflare"
    },
    {
        "title": "Software Engineer (Internship)",
        "company": "Figma",
        "location": "Remote",
        "salary_min": 90000,
        "salary_max": 130000,
        "job_type": "Internship",
        "work_mode": "Remote",
        "source": "Greenhouse",
        "description": "Join the product design engineering team. Build interactive graphics editors, canvas layers, and real-time collaboration engines.",
        "requirements": "Exceptional JavaScript/TypeScript skills, knowledge of Canvas, WebGL, or WebAssembly is a plus.",
        "url": "https://boards.greenhouse.io/figma"
    }
]


def seed_jobs(db: Session):
    """Populate database with realistic job listings if empty or no active jobs exist."""
    active_count = db.query(Job).filter(Job.is_active == True).count()
    if active_count > 0:
        return

    # If there are jobs in database but none are active, reactivate them
    total_count = db.query(Job).count()
    if total_count > 0:
        import logging
        logger = logging.getLogger("autoapply.job_service")
        logger.info("No active jobs found in database. Reactivating all jobs for testing...")
        db.query(Job).update({
            Job.is_active: True,
            Job.verification_status: "pending",
            Job.expiry_status: "active",
            Job.verification_score: 100.0,
            Job.last_verified_at: None
        })
        db.commit()
        return

    # Database is completely empty, seed initial jobs
    for i, jd in enumerate(SEED_JOBS):
        days_ago = random.randint(1, 30)
        is_intern = "Intern" in jd["title"]
        is_senior = "Senior" in jd["title"] or "Architect" in jd["title"] or "Lead" in jd["title"]
        exp_lvl = "Internship" if is_intern else ("Senior Level" if is_senior else "Entry Level")
        job = Job(
            title=jd["title"], company=jd["company"], location=jd["location"],
            salary_min=jd["salary_min"], salary_max=jd["salary_max"],
            job_type=jd["job_type"], work_mode=jd["work_mode"],
            experience_level=exp_lvl,
            description=jd["description"], requirements=jd["requirements"],
            source=jd["source"],
            url=jd["url"],
            posted_at=datetime.datetime.utcnow() - datetime.timedelta(days=days_ago),
            is_active=True,
            verification_status="pending",
            expiry_status="active",
            verification_score=100.0
        )
        db.add(job)
    db.commit()



import logging
logger = logging.getLogger("autoapply.job_service")

def filter_jobs(db: Session, role: str = None, location: str = None,
                work_mode: str = None, min_salary: int = None,
                skills: str = None, experience_level: str = None,
                date_posted: str = None,
                sort_by: str = "latest", skip: int = 0, limit: int = 50,
                user_id: int = None) -> List[Job]:
    """Filter and sort jobs with optional criteria and match score rank calculations."""
    q = db.query(Job).filter(Job.is_active == True)
    if role:
        q = q.filter(Job.title.ilike(f"%{role}%"))
    if location:
        q = q.filter(Job.location.ilike(f"%{location}%"))
    if work_mode:
        if work_mode.lower() == "remote":
            q = q.filter(Job.work_mode.ilike("Remote"))
        else:
            q = q.filter(Job.work_mode.ilike(f"%{work_mode}%"))
    if min_salary:
        q = q.filter(Job.salary_max >= min_salary)
    if experience_level:
        if experience_level.lower() == "fresher":
            q = q.filter((Job.experience_level.ilike("%entry%")) | (Job.experience_level.ilike("%fresher%")))
        else:
            q = q.filter(Job.experience_level.ilike(f"%{experience_level}%"))
    if date_posted == "today":
        q = q.filter(Job.posted_at >= datetime.datetime.utcnow() - datetime.timedelta(days=1))
    elif date_posted == "3days":
        q = q.filter(Job.posted_at >= datetime.datetime.utcnow() - datetime.timedelta(days=3))
    elif date_posted == "week":
        q = q.filter(Job.posted_at >= datetime.datetime.utcnow() - datetime.timedelta(days=7))
    if skills:
        for skill in skills.split(","):
            skill = skill.strip()
            q = q.filter(
                (Job.description.ilike(f"%{skill}%")) |
                (Job.requirements.ilike(f"%{skill}%"))
            )

    # Base query level sorting (fallback/initial)
    if sort_by == "highest_salary":
        q = q.order_by(Job.salary_max.desc())
    else:
        q = q.order_by(Job.posted_at.desc())

    jobs = q.all()

    # Calculate match_score dynamically if user_id is provided
    if user_id:
        from app.services.matching_service import match_resume_to_job
        from app.models import Resume

        primary_resume = db.query(Resume).filter(
            Resume.user_id == user_id,
            Resume.is_primary == True
        ).first()
        if not primary_resume:
            primary_resume = db.query(Resume).filter(Resume.user_id == user_id).first()

        for job in jobs:
            if primary_resume:
                try:
                    job.match_score = match_resume_to_job(db, primary_resume, job)
                except Exception as e:
                    logger.error(f"Error matching job {job.id} to resume: {str(e)}")
                    job.match_score = 0.0
            else:
                job.match_score = 0.0
    else:
        for job in jobs:
            job.match_score = 0.0

    from app.services.currency_service import enrich_job_currency
    for job in jobs:
        enrich_job_currency(job)
        job.easy_apply = any(domain in (job.url or "").lower() for domain in ["greenhouse.io", "lever.co", "wellfound.com", "swiggy", "stripe"]) or job.source in ["Greenhouse", "Lever", "Wellfound"]

    if sort_by == "best_match":
        jobs.sort(key=lambda x: x.match_score or 0.0, reverse=True)

    return jobs[skip : skip + limit]

