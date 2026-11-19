import { test, expect } from "@playwright/test";

test.describe("BreatheWiseAI Level 0 Smoke Verification", () => {
  test("homepage loads successfully and displays branding", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/BreatheWiseAI/);
    await expect(page.locator("h1")).toContainText("Breathe smarter.");
  });

  test("dashboard route is accessible", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.locator("h1")).toContainText("Air Quality & Smog Intelligence");
  });

  test("assistant route is accessible", async ({ page }) => {
    await page.goto("/assistant");
    await expect(page.locator("h1")).toContainText("BreatheWise AI Assistant");
  });

  test("health check API endpoint returns healthy status", async ({ request }) => {
    const response = await request.get("/api/health");
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.status).toBe("ok");
    expect(body.application).toBe("BreatheWiseAI");
  });
});

