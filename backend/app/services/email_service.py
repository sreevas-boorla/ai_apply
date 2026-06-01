"""SMTP Email Service utilizing FastAPI Background Tasks and responsive HTML templates."""
import logging
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import List, Dict, Any
import os
from fastapi import BackgroundTasks

logger = logging.getLogger("autoapply.email_service")

# SMTP Server Configurations
SMTP_HOST = os.getenv("SMTP_HOST", "smtp.gmail.com")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USERNAME = os.getenv("SMTP_USERNAME", "")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
SMTP_FROM_EMAIL = os.getenv("SMTP_FROM_EMAIL", "noreply@autoapply.ai")
SMTP_FROM_NAME = os.getenv("SMTP_FROM_NAME", "AutoApply AI")

# CSS Styled Base Layout template for emails
BASE_HTML_TEMPLATE = """
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{title}</title>
  <style>
    body {{
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background-color: #f8fafc;
      color: #334155;
      margin: 0;
      padding: 0;
      -webkit-font-smoothing: antialiased;
    }}
    .wrapper {{
      width: 100%;
      padding: 40px 0;
      background-color: #f8fafc;
    }}
    .container {{
      max-width: 600px;
      margin: 0 auto;
      background-color: #ffffff;
      border-radius: 16px;
      border: 1px solid #e2e8f0;
      overflow: hidden;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -2px rgba(0, 0, 0, 0.05);
    }}
    .header {{
      background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%);
      padding: 32px;
      text-align: center;
    }}
    .header h1 {{
      color: #ffffff;
      margin: 0;
      font-size: 24px;
      font-weight: 800;
      letter-spacing: -0.5px;
    }}
    .content {{
      padding: 40px;
      line-height: 1.6;
    }}
    .content h2 {{
      color: #0f172a;
      font-size: 20px;
      margin-top: 0;
      font-weight: 700;
    }}
    .button {{
      display: inline-block;
      padding: 12px 24px;
      background-color: #4f46e5;
      color: #ffffff !important;
      text-decoration: none;
      border-radius: 10px;
      font-weight: 600;
      font-size: 14px;
      margin: 24px 0;
      text-align: center;
      box-shadow: 0 4px 12px rgba(79, 70, 229, 0.2);
    }}
    .footer {{
      padding: 24px;
      background-color: #f1f5f9;
      text-align: center;
      font-size: 12px;
      color: #64748b;
      border-top: 1px solid #e2e8f0;
    }}
    .card {{
      background-color: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 20px;
      margin: 16px 0;
    }}
    .badge {{
      display: inline-block;
      padding: 4px 8px;
      border-radius: 9999px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }}
    .badge-applied {{ background-color: #dbeafe; color: #1e40af; }}
    .badge-interview {{ background-color: #dcfce7; color: #166534; }}
    .badge-rejected {{ background-color: #fee2e2; color: #991b1b; }}
    .badge-score {{ background-color: #fef9c3; color: #854d0e; }}
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="container">
      <div class="header">
        <h1>AutoApply AI</h1>
      </div>
      <div class="content">
        {content}
      </div>
      <div class="footer">
        <p>&copy; 2026 AutoApply AI. All rights reserved.</p>
        <p>100 Pine Street, San Francisco, CA 94111</p>
      </div>
    </div>
  </div>
</body>
</html>
"""


def _send_email_sync(to_email: str, subject: str, html_content: str):
    """Internal synchronous helper to dispatch emails using standard smtplib."""
    if not SMTP_USERNAME or not SMTP_PASSWORD:
        logger.info("[MOCK EMAIL SENDER] SMTP credentials not set. Logging email content:")
        logger.info(f"TO: {to_email}")
        logger.info(f"SUBJECT: {subject}")
        logger.info(f"BODY:\n{html_content}\n" + "-"*50)
        return

    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = f"{SMTP_FROM_NAME} <{SMTP_FROM_EMAIL}>"
        msg["To"] = to_email

        part_html = MIMEText(html_content, "html")
        msg.attach(part_html)

        # Establish SMTP connection
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=10) as server:
            server.starttls()
            server.login(SMTP_USERNAME, SMTP_PASSWORD)
            server.sendmail(SMTP_FROM_EMAIL, to_email, msg.as_string())
            
        logger.info(f"Successfully sent email to {to_email} with subject: {subject}")
    except Exception as e:
        logger.error(f"Failed to send email to {to_email} via SMTP: {str(e)}")


def queue_email(background_tasks: BackgroundTasks, to_email: str, subject: str, html_content: str):
    """Enqueues email sending to a FastAPI background task thread."""
    background_tasks.add_task(_send_email_sync, to_email, subject, html_content)


# ── Specific Templates and triggers ─────────────────────────────────────────

def send_status_update_email(
    background_tasks: BackgroundTasks,
    to_email: str,
    user_name: str,
    job_title: str,
    company: str,
    new_status: str
):
    """Dispatches application status update notifications."""
    badge_class = "badge-applied"
    if new_status == "interview":
        badge_class = "badge-interview"
    elif new_status == "rejected":
        badge_class = "badge-rejected"

    status_formatted = new_status.replace("_", " ").title()

    content = f"""
    <h2>Hello {user_name},</h2>
    <p>Your job application tracker status has updated.</p>
    <div class="card">
      <h3 style="margin:0 0 8px 0; color:#0f172a;">{job_title}</h3>
      <p style="margin:0 0 16px 0; color:#64748b;">{company}</p>
      <span class="badge {badge_class}">{status_formatted}</span>
    </div>
    <p>Sign in to your dashboard to review screenshots, notes, or schedule follow-up cover letters.</p>
    <a href="http://localhost:5173/applications" class="button">View Application Board</a>
    """
    html = BASE_HTML_TEMPLATE.format(title="Application Status Updated", content=content)
    queue_email(background_tasks, to_email, f"Status Update: {job_title} at {company}", html)


def send_interview_reminder_email(
    background_tasks: BackgroundTasks,
    to_email: str,
    user_name: str,
    job_title: str,
    company: str,
    scheduled_time: str
):
    """Dispatches interview scheduled reminders."""
    content = f"""
    <h2>Hi {user_name}!</h2>
    <p>This is a friendly reminder that you have an upcoming interview scheduled.</p>
    <div class="card" style="border-left: 4px solid #10b981;">
      <h3 style="margin:0 0 8px 0; color:#0f172a;">Interview scheduled with {company}</h3>
      <p style="margin:0 0 8px 0; color:#475569;"><strong>Role:</strong> {job_title}</p>
      <p style="margin:0; color:#64748b;"><strong>Time:</strong> {scheduled_time}</p>
    </div>
    <p>Get ready by reviewing your resume profile and tailored cover letters generated for this role.</p>
    <a href="http://localhost:5173/dashboard" class="button">Go to Dashboard</a>
    """
    html = BASE_HTML_TEMPLATE.format(title="Interview Reminder", content=content)
    queue_email(background_tasks, to_email, f"Reminder: Interview with {company} for {job_title}", html)


def send_job_match_alert_email(
    background_tasks: BackgroundTasks,
    to_email: str,
    user_name: str,
    matched_jobs: List[Dict[str, Any]]
):
    """Dispatches aggregated high semantic match alerts."""
    job_cards = ""
    for j in matched_jobs:
        score = j.get("match_score", 0)
        job_cards += f"""
        <div style="padding: 16px; border: 1px solid #e2e8f0; border-radius: 12px; margin-bottom: 12px; background-color: #ffffff;">
          <h4 style="margin:0 0 4px 0; color:#0f172a;">{j['title']}</h4>
          <p style="margin:0 0 12px 0; color:#64748b; font-size:13px;">{j['company']} &bull; {j.get('location', 'Remote')}</p>
          <span class="badge badge-score">{score}% Match Score</span>
        </div>
        """

    content = f"""
    <h2>Hello {user_name},</h2>
    <p>Our AutoApply matching engine has swept the job board and found new roles with high matching scores for your resume:</p>
    {job_cards}
    <p>Approve these matches in your settings to trigger automatic filling workflows.</p>
    <a href="http://localhost:5173/jobs" class="button">Review Matches</a>
    """
    html = BASE_HTML_TEMPLATE.format(title="New Job Match Alerts", content=content)
    queue_email(background_tasks, to_email, "AutoApply AI: New High-Match Job Opportunities", html)


def send_password_reset_email(
    background_tasks: BackgroundTasks,
    to_email: str,
    user_name: str,
    reset_url: str
):
    """Dispatches password recovery URL tokens."""
    content = f"""
    <h2>Hi {user_name},</h2>
    <p>We received a request to reset the password for your AutoApply AI account.</p>
    <p>Click the button below to set a new password. This reset link will expire in 24 hours.</p>
    <a href="{reset_url}" class="button">Reset Password</a>
    <p style="color: #64748b; font-size: 13px;">If you did not request a password reset, you can safely ignore this email.</p>
    """
    html = BASE_HTML_TEMPLATE.format(title="Reset Your Password", content=content)
    queue_email(background_tasks, to_email, "AutoApply AI: Reset Password Request", html)
