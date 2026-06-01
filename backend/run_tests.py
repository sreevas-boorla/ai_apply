"""Test Runner Utility for running unit and integration assertions."""
import sys

try:
    import pytest
    print("Pytest discovered. Invoking pytest test suite...")
    sys.exit(pytest.main(["-v"]))
except ImportError:
    print("Pytest module not found in python environment. Running manual test suite assertions...")
    
    # Simple Mock Testing framework to verify endpoints programmatically
    import unittest
    from fastapi.testclient import TestClient
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy.pool import StaticPool

    from app.database import Base, get_db
    from app.main import app
    from app.utils.auth import hash_password
    from app.models import User

    class TestAuthAndAdminEndpoints(unittest.TestCase):
        def setUp(self):
            # Setup in-memory SQLite DB
            self.engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
            TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=self.engine)
            Base.metadata.create_all(bind=self.engine)
            
            self.db = TestingSessionLocal()
            
            # Override dependency
            def override_get_db():
                try:
                    yield self.db
                finally:
                    pass
            app.dependency_overrides[get_db] = override_get_db
            self.client = TestClient(app)

            # Seed users
            self.hashed_pwd = hash_password("password123")
            self.user = User(
                email="test@example.com",
                password_hash=self.hashed_pwd,
                full_name="Test User",
                is_active=True,
                subscription_tier="free"
            )
            self.admin = User(
                email="admin@example.com",
                password_hash=hash_password("adminpassword"),
                full_name="Admin User",
                is_active=True,
                is_admin=True,
                subscription_tier="pro"
            )
            self.db.add(self.user)
            self.db.add(self.admin)
            self.db.commit()

        def tearDown(self):
            self.db.close()
            Base.metadata.drop_all(bind=self.engine)
            app.dependency_overrides.clear()

        def test_user_registration(self):
            print("Running test_user_registration...")
            response = self.client.post(
                "/api/auth/register",
                json={"email": "newuser@example.com", "password": "strongpassword123", "full_name": "New User"}
            )
            self.assertEqual(response.status_code, 201)
            data = response.json()
            self.assertIn("access_token", data)
            self.assertIn("refresh_token", data)

        def test_user_login(self):
            print("Running test_user_login...")
            response = self.client.post(
                "/api/auth/login",
                json={"email": "test@example.com", "password": "password123"}
            )
            self.assertEqual(response.status_code, 200)
            data = response.json()
            self.assertIn("access_token", data)

        def test_admin_stats_unauthorized(self):
            print("Running test_admin_stats_unauthorized...")
            login_resp = self.client.post(
                "/api/auth/login",
                json={"email": "test@example.com", "password": "password123"}
            )
            token = login_resp.json()["access_token"]
            
            response = self.client.get(
                "/api/admin/stats",
                headers={"Authorization": f"Bearer {token}"}
            )
            self.assertEqual(response.status_code, 403)

        def test_admin_stats_authorized(self):
            print("Running test_admin_stats_authorized...")
            login_resp = self.client.post(
                "/api/auth/login",
                json={"email": "admin@example.com", "password": "adminpassword"}
            )
            token = login_resp.json()["access_token"]
            
            response = self.client.get(
                "/api/admin/stats",
                headers={"Authorization": f"Bearer {token}"}
            )
            self.assertEqual(response.status_code, 200)
            self.assertIn("total_users", response.json())

        def test_suspend_user_flow(self):
            print("Running test_suspend_user_flow...")
            # Login as Admin
            admin_login = self.client.post(
                "/api/auth/login",
                json={"email": "admin@example.com", "password": "adminpassword"}
            )
            admin_token = admin_login.json()["access_token"]

            # Suspend user
            suspend_resp = self.client.post(
                f"/api/admin/users/{self.user.id}/status",
                json={"is_active": False},
                headers={"Authorization": f"Bearer {admin_token}"}
            )
            self.assertEqual(suspend_resp.status_code, 200)

            # Login as User
            user_login = self.client.post(
                "/api/auth/login",
                json={"email": "test@example.com", "password": "password123"}
            )
            self.assertEqual(user_login.status_code, 200)
            user_token = user_login.json()["access_token"]

            # Access profile - must fail because user is suspended
            profile_resp = self.client.get(
                "/api/auth/me",
                headers={"Authorization": f"Bearer {user_token}"}
            )
            self.assertEqual(profile_resp.status_code, 403)

    from app.models import Job

    class TestJobsEndpoints(unittest.TestCase):
        def setUp(self):
            from unittest.mock import patch, AsyncMock
            self.patcher = patch("app.routers.jobs.verify_job_url_http_detailed")
            self.mock_verify = self.patcher.start()
            
            # Use AsyncMock since the endpoint calls verify_job_url_http_detailed asynchronously
            mock_fut = AsyncMock()
            mock_fut.return_value = ("verified", 100.0)
            self.mock_verify.side_effect = mock_fut

            self.engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
            TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=self.engine)
            Base.metadata.create_all(bind=self.engine)
            
            self.db = TestingSessionLocal()
            
            def override_get_db():
                try:
                    yield self.db
                finally:
                    pass
            app.dependency_overrides[get_db] = override_get_db
            self.client = TestClient(app)

            # Seed user
            self.user = User(
                email="test@example.com",
                password_hash=hash_password("password123"),
                full_name="Test User",
                is_active=True,
                subscription_tier="free"
            )
            self.db.add(self.user)
            self.db.commit()

            # Login user
            login_resp = self.client.post(
                "/api/auth/login",
                json={"email": "test@example.com", "password": "password123"}
            )
            self.token = login_resp.json()["access_token"]

            # Seed Jobs
            job1 = Job(
                title="Frontend Developer Intern",
                company="Swiggy",
                location="Bengaluru",
                salary_min=180000,
                salary_max=360000,
                job_type="Internship",
                work_mode="Remote",
                experience_level="Internship",
                source="LinkedIn",
                url="https://example.com/job1",
                is_active=True
            )
            job2 = Job(
                title="Associate Software Engineer",
                company="Swiggy",
                location="Hyderabad",
                salary_min=450000,
                salary_max=800000,
                job_type="Full-time",
                work_mode="Hybrid",
                experience_level="Entry Level",
                source="Indeed",
                url="https://example.com/job2",
                is_active=True
            )
            job3 = Job(
                title="Software Engineer",
                company="Stripe",
                location="San Francisco, CA",
                salary_min=120000,
                salary_max=180000,
                job_type="Full-time",
                work_mode="Hybrid",
                experience_level="Mid Level",
                source="LinkedIn",
                url="https://example.com/job3",
                is_active=True
            )
            self.db.add(job1)
            self.db.add(job2)
            self.db.add(job3)
            self.db.commit()

        def tearDown(self):
            self.patcher.stop()
            self.db.close()
            Base.metadata.drop_all(bind=self.engine)
            app.dependency_overrides.clear()

        def test_list_jobs_and_filtering(self):
            print("Running test_list_jobs_and_filtering...")
            response = self.client.get(
                "/api/jobs?experience_level=Internship",
                headers={"Authorization": f"Bearer {self.token}"}
            )
            self.assertEqual(response.status_code, 200)
            data = response.json()
            self.assertEqual(len(data), 1)
            self.assertEqual(data[0]["title"], "Frontend Developer Intern")

        def test_jobs_sorting_highest_salary(self):
            print("Running test_jobs_sorting_highest_salary...")
            response = self.client.get(
                "/api/jobs?sort_by=highest_salary",
                headers={"Authorization": f"Bearer {self.token}"}
            )
            self.assertEqual(response.status_code, 200)
            data = response.json()
            # Indian INR salaries are 800k and 360k, USD stripe salary is 180k (which is sorted lower than 800k and 360k in raw max salary values)
            self.assertEqual(len(data), 3)
            self.assertEqual(data[0]["title"], "Associate Software Engineer")

        def test_salary_conversion_and_currency_metadata(self):
            print("Running test_salary_conversion_and_currency_metadata...")
            response = self.client.get(
                "/api/jobs",
                headers={"Authorization": f"Bearer {self.token}"}
            )
            self.assertEqual(response.status_code, 200)
            data = response.json()
            self.assertEqual(len(data), 3)
            
            # Find Swiggy and Stripe jobs in list
            swiggy_job = next(j for j in data if j["company"] == "Swiggy" and j["title"] == "Associate Software Engineer")
            stripe_job = next(j for j in data if j["company"] == "Stripe")
            
            # Swiggy job should be detected as INR
            self.assertEqual(swiggy_job["original_currency"], "INR")
            self.assertEqual(swiggy_job["converted_currency"], "USD")
            self.assertGreater(swiggy_job["converted_salary_min"], 0)
            
            # Stripe job should be detected as USD
            self.assertEqual(stripe_job["original_currency"], "USD")
            self.assertEqual(stripe_job["converted_currency"], "INR")
            self.assertGreater(stripe_job["converted_salary_min"], stripe_job["salary_min"])

    from unittest.mock import AsyncMock, patch
    from app.services.job_aggregator import (
        company_matches_domain,
        validate_url_responsive
    )

    class TestJobAggregatorAndValidation(unittest.TestCase):
        def test_company_matches_domain(self):
            print("Running test_company_matches_domain...")
            self.assertTrue(company_matches_domain("Stripe", "https://boards.greenhouse.io/stripe/jobs/123"))
            self.assertTrue(company_matches_domain("Vercel", "https://jobs.lever.co/vercel/abc"))
            self.assertTrue(company_matches_domain("Swiggy", "https://www.swiggy.com/careers/"))
            self.assertFalse(company_matches_domain("Google", "https://boards.greenhouse.io/stripe/jobs/123"))
            self.assertFalse(company_matches_domain("Stripe", "https://jobs.lever.co/vercel/abc"))

        @patch("httpx.AsyncClient.get")
        @patch("httpx.AsyncClient.head")
        def test_validate_url_responsive(self, mock_head, mock_get):
            print("Running test_validate_url_responsive...")
            mock_head_resp = AsyncMock()
            mock_head_resp.status_code = 200
            mock_head.return_value = mock_head_resp
            
            import asyncio
            try:
                loop = asyncio.get_event_loop()
            except RuntimeError:
                loop = asyncio.new_event_loop()
                asyncio.set_event_loop(loop)
                
            res = loop.run_until_complete(validate_url_responsive("https://boards.greenhouse.io/stripe"))
            self.assertTrue(res)

            mock_head.side_effect = Exception("Connection error")
            mock_get.side_effect = Exception("Connection error")
            res_fail = loop.run_until_complete(validate_url_responsive("https://nonexistent-url-pattern.com"))
            self.assertFalse(res_fail)

    from app.services.validation_service import (
        verify_job_url_http,
        validate_job_realtime
    )

    class TestValidationService(unittest.TestCase):
        def setUp(self):
            self.engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
            TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=self.engine)
            Base.metadata.create_all(bind=self.engine)
            self.db = TestingSessionLocal()
            
            # Seed a job
            self.job_valid = Job(
                title="Software Engineer",
                company="Stripe",
                location="Remote",
                url="https://boards.greenhouse.io/stripe/jobs/1",
                source="Greenhouse",
                is_active=True
            )
            self.job_invalid = Job(
                title="Mock Job",
                company="Nonexistent",
                location="Remote",
                url="https://nonexistent-url-pattern.com/careers/1",
                source="LinkedIn",
                is_active=True
            )
            self.db.add(self.job_valid)
            self.db.add(self.job_invalid)
            self.db.commit()

        def tearDown(self):
            self.db.close()
            Base.metadata.drop_all(bind=self.engine)

        @patch("httpx.AsyncClient.head")
        def test_validate_job_realtime_success(self, mock_head):
            print("Running test_validate_job_realtime_success...")
            mock_resp = AsyncMock()
            mock_resp.status_code = 200
            mock_resp.url = "https://boards.greenhouse.io/stripe/jobs/1"
            mock_head.return_value = mock_resp
            
            import asyncio
            try:
                loop = asyncio.get_event_loop()
            except RuntimeError:
                loop = asyncio.new_event_loop()
                asyncio.set_event_loop(loop)
                
            res = loop.run_until_complete(validate_job_realtime(self.job_valid.id, self.db))
            
            self.assertIsNotNone(res)
            self.assertEqual(res.verification_status, "verified")
            self.assertTrue(res.is_active)
            self.assertIsNotNone(res.last_verified_at)

        @patch("httpx.AsyncClient.head")
        @patch("httpx.AsyncClient.get")
        def test_validate_job_realtime_expired(self, mock_get, mock_head):
            print("Running test_validate_job_realtime_expired...")
            mock_resp = AsyncMock()
            mock_resp.status_code = 404
            mock_resp.url = "https://nonexistent-url-pattern.com/careers/1"
            mock_head.return_value = mock_resp
            mock_get.return_value = mock_resp
            
            import asyncio
            try:
                loop = asyncio.get_event_loop()
            except RuntimeError:
                loop = asyncio.new_event_loop()
                asyncio.set_event_loop(loop)
                
            res = loop.run_until_complete(validate_job_realtime(self.job_invalid.id, self.db))
            
            self.assertIsNotNone(res)
            self.assertEqual(res.verification_status, "expired")
            self.assertFalse(res.is_active)

    suite1 = unittest.TestLoader().loadTestsFromTestCase(TestAuthAndAdminEndpoints)
    suite2 = unittest.TestLoader().loadTestsFromTestCase(TestJobsEndpoints)
    suite3 = unittest.TestLoader().loadTestsFromTestCase(TestJobAggregatorAndValidation)
    suite4 = unittest.TestLoader().loadTestsFromTestCase(TestValidationService)
    suite = unittest.TestSuite([suite1, suite2, suite3, suite4])
    runner = unittest.TextTestRunner(verbosity=2)
    result = runner.run(suite)
    sys.exit(0 if result.wasSuccessful() else 1)

