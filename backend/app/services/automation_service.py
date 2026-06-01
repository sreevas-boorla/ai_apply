"""Playwright Browser Automation Service for autofilling and submitting job applications."""
import asyncio
import logging
import os
from typing import Optional
from sqlalchemy.orm import Session
from app.models import Application, Resume, User, Job, Analytics
from app.config import UPLOAD_DIR

# Initialize logger
logger = logging.getLogger("autoapply.automation_service")

# Make sure screenshots folder exists
SCREENSHOTS_DIR = os.path.join(UPLOAD_DIR, "screenshots")
os.makedirs(SCREENSHOTS_DIR, exist_ok=True)

# Try importing playwright
try:
    from playwright.async_api import async_playwright, Page, Browser
    PLAYWRIGHT_INSTALLED = True
except ImportError:
    PLAYWRIGHT_INSTALLED = False
    logger.warning("Playwright is not installed. Running in mock/sandbox automation mode.")
    Page = "Any"
    Browser = "Any"


def _log_event(db: Session, user_id: int, event_type: str, message: str, payload: dict = None):
    """Log an event to the Analytics table for notifications."""
    try:
        p = {"message": message}
        if payload:
            p.update(payload)
        evt = Analytics(user_id=user_id, event_type=event_type, payload=p)
        db.add(evt)
        db.commit()
    except Exception as e:
        logger.error(f"Failed to log analytics event: {e}")


async def autofill_and_apply_workflow(db: Session, application_id: int) -> bool:
    """Core workflow to automate form filling, handle resume uploads, and wait for human approval."""
    # 1. Fetch application, user, job, and resume data
    app_record = db.query(Application).filter(Application.id == application_id).first()
    if not app_record:
        logger.error(f"Application {application_id} not found.")
        return False

    user = db.query(User).filter(User.id == app_record.user_id).first()
    job = db.query(Job).filter(Job.id == app_record.job_id).first()
    resume = db.query(Resume).filter(Resume.id == app_record.resume_id).first() if app_record.resume_id else None

    if not user or not job:
        logger.error("User or Job information missing for automation.")
        app_record.status = "failed"
        app_record.notes = "Missing user or job details."
        db.commit()
        return False

    if not resume:
        # Fallback to user's primary resume
        resume = db.query(Resume).filter(Resume.user_id == user.id, Resume.is_primary == True).first()
        if not resume:
            resume = db.query(Resume).filter(Resume.user_id == user.id).first()

    if not resume:
        logger.error(f"No resume found for User ID: {user.id}")
        app_record.status = "failed"
        app_record.notes = "No resume uploaded."
        db.commit()
        _log_event(db, user.id, "automation_failed", f"Autofill failed for {job.title} at {job.company}. No resume found.")
        return False

    logger.info(f"Starting automation workflow for App ID: {application_id} ({job.title} at {job.company})")
    app_record.status = "filling"
    app_record.notes = "Autofilling form fields..."
    db.commit()
    _log_event(db, user.id, "automation_started", f"Playwright autofill started for {job.title} at {job.company}.", {"job_title": job.title, "company": job.company})

    if not PLAYWRIGHT_INSTALLED:
        # Mock/sandbox mode execution
        await asyncio.sleep(3)  # Simulating browser actions
        app_record.status = "pending_approval"
        app_record.notes = "Form filled (Mock). Waiting for human approval."
        db.commit()
        _log_event(db, user.id, "pending_approval", f"Form filled for {job.title} at {job.company}. Waiting for your approval.", {"job_title": job.title, "company": job.company})
        return True

    # 2. Setup Playwright execution with retry wrapper
    max_retries = 3
    for attempt in range(1, max_retries + 1):
        try:
            success = await _run_playwright_filling(db, app_record, user, job, resume)
            if success:
                return True
        except Exception as e:
            logger.error(f"Playwright automation attempt {attempt} failed: {str(e)}")
            if attempt == max_retries:
                app_record.status = "failed"
                app_record.notes = f"Automation failed after {max_retries} attempts: {str(e)}"
                db.commit()
                return False
            await asyncio.sleep(2 * attempt) # Exponential backoff
            
    return False


async def _run_playwright_filling(
    db: Session,
    app_record: Application,
    user: User,
    job: Job,
    resume: Resume
) -> bool:
    """Internal method executing the Playwright browser steps."""
    async with async_playwright() as p:
        # Configure browser options
        headless = os.getenv("PLAYWRIGHT_HEADLESS", "True").lower() == "true"
        browser = await p.chromium.launch(headless=headless)
        context = await browser.new_context(viewport={"width": 1280, "height": 800})
        page = await context.new_page()

        try:
            url = job.url or "https://careers.example.com/apply"
            logger.info(f"Navigating to: {url}")
            await page.goto(url, wait_until="networkidle", timeout=30000)

            # 3. Detect Job Application Platform (Greenhouse, Lever, or generic)
            is_lever = "lever.co" in url
            is_greenhouse = "greenhouse.io" in url

            # 4. Fill text inputs with smart selectors
            # Full Name / First Name / Last Name
            if is_lever:
                await _safe_fill(page, "input[name='name']", user.full_name or "Applicant Name")
                await _safe_fill(page, "input[name='email']", user.email)
                await _safe_fill(page, "input[name='phone']", user.phone or "123-456-7890")
                await _safe_fill(page, "input[name='urls[LinkedIn]']", user.linkedin_url or "")
            elif is_greenhouse:
                await _safe_fill(page, "input#first_name", user.full_name.split()[0] if user.full_name else "Applicant")
                await _safe_fill(page, "input#last_name", user.full_name.split()[-1] if user.full_name and len(user.full_name.split()) > 1 else "Name")
                await _safe_fill(page, "input#email", user.email)
                await _safe_fill(page, "input#phone", user.phone or "123-456-7890")
                await _safe_fill(page, "input#job_application_answers_attributes_0_text_value", user.linkedin_url or "")
            else:
                # Generic filling using common attributes
                await _safe_fill(page, "input[name*='name'], input[id*='name']", user.full_name)
                await _safe_fill(page, "input[type='email'], input[name*='email']", user.email)
                await _safe_fill(page, "input[type='tel'], input[name*='phone']", user.phone)

            # Autofill cover letter if available
            cover_letter_text = app_record.cover_letter or f"Dear Hiring Team,\n\nI am writing to express my interest in the {job.title} role at {job.company}."
            if is_lever:
                await _safe_fill(page, "textarea[name='comments']", cover_letter_text)
            elif is_greenhouse:
                await _safe_fill(page, "textarea#cover_letter_text", cover_letter_text)
            else:
                await _safe_fill(page, "textarea[name*='letter'], textarea[id*='letter']", cover_letter_text)

            # 5. Handle File Uploads (Resume PDF/DOCX)
            if resume.file_path and os.path.exists(resume.file_path):
                file_input_selector = ""
                if is_lever:
                    file_input_selector = "input[type='file'][name='resume']"
                elif is_greenhouse:
                    file_input_selector = "input[type='file'][id='resume_file']"
                else:
                    file_input_selector = "input[type='file'][name*='resume'], input[type='file'][id*='resume']"

                if file_input_selector:
                    try:
                        file_input = page.locator(file_input_selector)
                        await file_input.set_input_files(resume.file_path)
                        logger.info(f"Successfully uploaded resume file: {resume.file_path}")
                    except Exception as upload_err:
                        logger.warning(f"Failed to upload resume file: {str(upload_err)}")

            # 6. Save Application Draft Screenshot
            draft_screenshot_path = os.path.join(SCREENSHOTS_DIR, f"app_{app_record.id}_draft.png")
            await page.screenshot(path=draft_screenshot_path, full_page=True)
            logger.info(f"Saved draft application screenshot: {draft_screenshot_path}")

            # 7. Pause & Wait for human approval (DB state-polling)
            app_record.status = "pending_approval"
            app_record.notes = "Autofill complete. Pending human approval before submitting."
            db.commit()
            _log_event(db, user.id, "pending_approval", f"Form filled for {job.title} at {job.company}. Waiting for your approval.", {"job_title": job.title, "company": job.company})

            # Poll database status for approval (timeout after 5 minutes / 300 seconds)
            poll_interval = 2.0
            total_timeout = 300.0
            elapsed = 0.0

            approved = False
            while elapsed < total_timeout:
                db.refresh(app_record)
                if app_record.status == "approved":
                    approved = True
                    break
                elif app_record.status in ["saved", "failed", "rejected"]:
                    logger.info("Application submission cancelled or modified by user.")
                    break
                await asyncio.sleep(poll_interval)
                elapsed += poll_interval

            if not approved:
                logger.warning("Human approval timeout or cancellation. Closing application.")
                app_record.status = "saved"
                app_record.notes = "Submission cancelled or timed out waiting for approval."
                db.commit()
                _log_event(db, user.id, "automation_cancelled", f"Autofill submission for {job.title} at {job.company} was cancelled or timed out.", {"job_title": job.title, "company": job.company})
                return False

            # 8. Submit form
            app_record.status = "submitting"
            app_record.notes = "Submitting application..."
            db.commit()

            submit_selector = ""
            if is_lever:
                submit_selector = "button[id='submit-btn']"
            elif is_greenhouse:
                submit_selector = "input#submit_app"
            else:
                submit_selector = "button[type='submit'], input[type='submit']"

            if submit_selector:
                await page.locator(submit_selector).click()
                await page.wait_for_load_state("networkidle")
                await asyncio.sleep(3) # Wait for confirmation message

            # 9. Save Success Screenshot and mark complete
            success_screenshot_path = os.path.join(SCREENSHOTS_DIR, f"app_{app_record.id}_success.png")
            await page.screenshot(path=success_screenshot_path, full_page=True)
            
            app_record.status = "applied"
            app_record.notes = "Application successfully submitted via Playwright."
            app_record.applied_at = db.query(Application).filter(Application.id == app_record.id).first().applied_at or db.query(Application).filter(Application.id == app_record.id).first().updated_at
            db.commit()
            _log_event(db, user.id, "automation_completed", f"Application submitted to {job.title} at {job.company}!", {"job_title": job.title, "company": job.company})
            logger.info(f"Successful application submission for App ID: {app_record.id}")
            return True

        finally:
            await context.close()
            await browser.close()


async def _safe_fill(page: Page, selector: str, value: str):
    """Safely fill an input field if it is present on the page."""
    if not value:
        return
    try:
        locator = page.locator(selector).first
        if await locator.count() > 0:
            await locator.scroll_into_view_if_needed()
            await locator.fill(value)
            logger.info(f"Filled: {selector}")
    except Exception as e:
        logger.warning(f"Could not fill selector '{selector}': {str(e)}")
