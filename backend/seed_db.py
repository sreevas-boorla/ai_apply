import sys
import os

# Adjust sys.path to find 'app'
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.database import SessionLocal, engine, Base
from app.models import Job
from app.services.job_service import seed_jobs

def run_seeding():
    print("Initializing Database Seeding...")
    # Bind engine and ensure all tables exist
    Base.metadata.create_all(bind=engine)
    
    db = SessionLocal()
    try:
        # Clear out existing jobs to ensure clean slate of 10 real-world jobs
        print("Clearing existing jobs from SQLite to ensure fresh real-world seed data...")
        db.query(Job).delete()
        db.commit()
        
        # Seed initial listings
        seed_jobs(db)
        
        # Verify and display what is seeded
        jobs = db.query(Job).all()
        print(f"Successfully seeded/re-activated {len(jobs)} jobs in the database:")
        for idx, job in enumerate(jobs):
            print(f"  {idx+1}. [{job.company}] {job.title} - {job.url} (Active: {job.is_active})")
            
    except Exception as e:
        print(f"Error during seeding: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    run_seeding()
