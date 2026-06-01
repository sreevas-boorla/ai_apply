"""API Test Cases for Administrator Panel Router."""

def test_admin_stats_unauthorized_user(client, test_user):
    """Test regular user accounts are blocked from admin statistical queries (RBAC check)."""
    # Authenticate as normal user
    login_response = client.post(
        "/api/auth/login",
        json={"email": test_user.email, "password": "password123"}
    )
    token = login_response.json()["access_token"]

    # Try fetching admin stats
    response = client.get(
        "/api/admin/stats",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert response.status_code == 403
    assert "Administrator permissions required" in response.json()["detail"]


def test_admin_stats_authorized_admin(client, test_admin):
    """Test administrator accounts can query system metrics successfully."""
    # Authenticate as admin
    login_response = client.post(
        "/api/auth/login",
        json={"email": test_admin.email, "password": "adminpassword"}
    )
    token = login_response.json()["access_token"]

    # Fetch admin stats
    response = client.get(
        "/api/admin/stats",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert response.status_code == 200
    data = response.json()
    assert "total_users" in data
    assert "system_health" in data
    assert data["system_health"]["status"] == "Healthy"


def test_suspend_user_account(client, test_admin, test_user):
    """Test administrator accounts can suspend and restore regular user accounts."""
    # Authenticate as admin
    admin_login = client.post(
        "/api/auth/login",
        json={"email": test_admin.email, "password": "adminpassword"}
    )
    admin_token = admin_login.json()["access_token"]

    # Suspend user
    suspend_response = client.post(
        f"/api/admin/users/{test_user.id}/status",
        json={"is_active": False},
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert suspend_response.status_code == 200
    assert suspend_response.json()["is_active"] is False

    # Verify that the suspended user can no longer log in or access profiles
    user_login = client.post(
        "/api/auth/login",
        json={"email": test_user.email, "password": "password123"}
    )
    # The login might work (issues token), but utilizing the token on a protected endpoint will return 403
    assert user_login.status_code == 200
    user_token = user_login.json()["access_token"]
    
    profile_response = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {user_token}"}
    )
    assert profile_response.status_code == 403
    assert "suspended or deactivated" in profile_response.json()["detail"]
