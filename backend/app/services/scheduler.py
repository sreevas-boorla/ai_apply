"""Background Scheduler Service for continuous job aggregation, validation, and pruning."""
import asyncio
import logging
from apscheduler.schedulers.background import BackgroundScheduler
from app.database import SessionLocal
from app.services.validation_service import auto_delete_stale_jobs, validate_multiple_jobs_realtime
from app.models import Job

logger = logging.getLogger("autoapply.scheduler")

# Instantiate singleton background scheduler
scheduler = BackgroundScheduler(daemon=True)

def run_periodic_fresher_job_sync():
    """Synchronous periodic task combining scraping, freshness checks, and stale job pruning."""
    logger.info("Scheduler: Triggering periodic job aggregation and validation sweep...")
    db = SessionLocal()
    try:
        # 1. Run Scraper Aggregation
        from app.services.job_aggregator import async_run_aggregation
        logger.info("Scheduler: Starting scraper sweep...")
        asyncio.run(async_run_aggregation(db))
        
        # 2. Run Freshness URL Validation for all active jobs
        logger.info("Scheduler: Refreshing URL verification status for active listings...")
        active_jobs = db.query(Job).filter(Job.is_active == True).all()
        job_ids = [j.id for j in active_jobs]
        if job_ids:
            asyncio.run(validate_multiple_jobs_realtime(job_ids, db))
            
        # 3. Purge Stale/Expired Jobs older than 30 days
        logger.info("Scheduler: Purging stale vacancies older than 30 days...")
        deleted_count = auto_delete_stale_jobs(db, max_age_days=30)
        logger.info(f"Scheduler periodic run completed. Stale jobs removed: {deleted_count}")
        
    except Exception as e:
        logger.error(f"Scheduler periodic run encountered error: {str(e)}", exc_info=True)
    finally:
        db.close()

def start_scheduler():
    """Start the background scheduler thread."""
    if not scheduler.running:
        logger.info("Initializing Background Scheduler...")
        # Add task to run every 30 minutes
        scheduler.add_job(
            run_periodic_fresher_job_sync,
            "interval",
            minutes=30,
            id="periodic_job_refresh",
            replace_existing=True
        )
        scheduler.start()
        logger.info("Background Scheduler started successfully. Task periodic_job_refresh configured for 30m intervals.")
    else:
        logger.warning("Background Scheduler is already running.")

def shutdown_scheduler():
    """Stop the background scheduler thread."""
    if scheduler.running:
        scheduler.shutdown()
        logger.info("Background Scheduler shutdown successfully.")
