"""Pytest fixtures and configuration setup for backend testing."""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.utils.auth import hash_password

# Use in-memory SQLite for fast testing
SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(name="db_session", scope="function")
def fixture_db_session():
    """Create a clean in-memory database instance for each test run."""
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture(name="client", scope="function")
def fixture_client(db_session):
    """Create a FastAPI TestClient overriding the database connection dependency."""
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture(name="test_user")
def fixture_test_user(db_session):
    """Seed a default mock user account for authenticated tests."""
    from app.models import User
    hashed_pwd = hash_password("password123")
    user = User(
        email="test@example.com",
        password_hash=hashed_pwd,
        full_name="Test User",
        is_active=True,
        subscription_tier="free"
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


@pytest.fixture(name="test_admin")
def fixture_test_admin(db_session):
    """Seed a default mock administrator account for privileged tests."""
    from app.models import User
    hashed_pwd = hash_password("adminpassword")
    admin = User(
        email="admin_test@example.com",
        password_hash=hashed_pwd,
        full_name="Test Administrator",
        is_active=True,
        is_admin=True,
        subscription_tier="pro"
    )
    db_session.add(admin)
    db_session.commit()
    db_session.refresh(admin)
    return admin
