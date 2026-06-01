import { test, expect } from '@playwright/test';

test.describe('AutoApply AI E2E User Flow', () => {
  
  test('User can signup and view empty dashboard state', async ({ page }) => {
    // Navigate to homepage/login
    await page.goto('/login');
    await expect(page).toHaveTitle(/AutoApply AI/);

    // Switch to Register form
    await page.click('button:has-text("Sign Up")');

    // Fill registration credentials
    await page.fill('input[placeholder*="Email"]', 'playwright_user@example.com');
    await page.fill('input[placeholder*="Password"]', 'securePassword123');
    await page.fill('input[placeholder*="Full Name"]', 'Playwright Tester');

    // Intercept mock API calls to signup
    await page.route('**/api/auth/register', async (route) => {
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          access_token: 'mock-jwt-access-token',
          refresh_token: 'mock-jwt-refresh-token',
          token_type: 'bearer'
        })
      });
    });

    // Mock dashboard metrics call
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 10,
          email: 'playwright_user@example.com',
          full_name: 'Playwright Tester',
          is_admin: false,
          is_active: true,
          subscription_tier: 'free'
        })
      });
    });

    // Submit form
    await page.click('button[type="submit"]');

    // Verify redirect to dashboard
    await expect(page).toHaveURL('/');
    await expect(page.locator('h1')).toContainText('Dashboard');
  });

  test('Admin user can view Admin Panel controls', async ({ page }) => {
    // Navigate to login
    await page.goto('/login');

    // Fill administrator credentials
    await page.fill('input[placeholder*="Email"]', 'admin@autoapply.ai');
    await page.fill('input[placeholder*="Password"]', 'adminpassword');

    // Intercept login
    await page.route('**/api/auth/login', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          access_token: 'mock-admin-token',
          refresh_token: 'mock-admin-refresh-token',
          token_type: 'bearer'
        })
      });
    });

    // Mock profile as Administrator
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 1,
          email: 'admin@autoapply.ai',
          full_name: 'System Administrator',
          is_admin: true,
          is_active: true,
          subscription_tier: 'pro'
        })
      });
    });

    // Submit Login form
    await page.click('button[type="submit"]');

    // Verify redirected and sidebar contains "Admin Panel"
    await expect(page).toHaveURL('/');
    const adminLink = page.locator('a:has-text("Admin Panel")');
    await expect(adminLink).toBeVisible();

    // Click link and verify path
    await adminLink.click();
    await expect(page).toHaveURL('/admin');
    await expect(page.locator('h1')).toContainText('Admin Panel');
  });
});
