"""API Test Cases for Authentication Router."""

def test_register_user(client):
    """Test user registration is successful with valid credentials."""
    response = client.post(
        "/api/auth/register",
        json={
            "email": "newuser@example.com",
            "password": "strongpassword123",
            "full_name": "New User"
        }
    )
    assert response.status_code == 201
    data = response.json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["token_type"] == "bearer"


def test_register_duplicate_email(client, test_user):
    """Test user registration fails if email is already taken."""
    response = client.post(
        "/api/auth/register",
        json={
            "email": test_user.email,
            "password": "anotherpassword",
            "full_name": "Duplicate User"
        }
    )
    assert response.status_code == 400
    assert "Email already registered" in response.json()["detail"]


def test_login_user(client, test_user):
    """Test user login returns a valid token pair."""
    response = client.post(
        "/api/auth/login",
        json={
            "email": test_user.email,
            "password": "password123"
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert "refresh_token" in data


def test_login_invalid_password(client, test_user):
    """Test user login fails with incorrect password credentials."""
    response = client.post(
        "/api/auth/login",
        json={
            "email": test_user.email,
            "password": "wrongpassword"
        }
    )
    assert response.status_code == 401
    assert "Incorrect email or password" in response.json()["detail"]


def test_get_current_profile_authenticated(client, test_user):
    """Test getting profile endpoint works with valid JWT headers."""
    # First login to acquire token
    login_response = client.post(
        "/api/auth/login",
        json={
            "email": test_user.email,
            "password": "password123"
        }
    )
    token = login_response.json()["access_token"]
    
    # Access profile
    profile_response = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert profile_response.status_code == 200
    profile_data = profile_response.json()
    assert profile_data["email"] == test_user.email
    assert profile_data["full_name"] == test_user.full_name


def test_get_profile_unauthenticated(client):
    """Test profile endpoint rejects requests lacking JWT headers."""
    response = client.get("/api/auth/me")
    assert response.status_code == 401
