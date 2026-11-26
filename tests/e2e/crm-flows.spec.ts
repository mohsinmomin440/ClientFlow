import { expect, test } from "@playwright/test";

test.describe("ClientFlow End-to-End Workflows", () => {
  test("redirects unauthenticated user from /dashboard to /login and rejects invalid credentials", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);

    await page.fill("#email", "admin@clientflow.demo");
    await page.fill("#password", "WrongPassword123");
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(/\/login/);
  });

  test("registers a new user with an isolated company workspace and reaches dashboard", async ({
    page,
  }) => {
    const suffix = Date.now();
    await page.goto("/register");
    await page.fill("#organizationName", `E2E Workspace ${suffix}`);
    await page.fill("#name", "Playwright Owner");
    await page.fill("#email", `owner.${suffix}@e2etest.io`);
    await page.fill("#password", "SecurePass123");
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
    await expect(page.getByText(/Welcome back, Playwright/i)).toBeVisible();
  });

  test("logs in as Demo Admin, toggles theme, creates & converts lead, inspects pipeline, analytics, and admin", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Admin", exact: true }).click();
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
    await expect(page.getByText(/Welcome back, Mohsin/i)).toBeVisible();
    await expect(page.getByText("Total Leads")).toBeVisible();
    await expect(page.getByText("Sales Overview")).toBeVisible();

    // Toggle Light -> Dark theme
    const themeToggle = page.getByRole("button", { name: /Switch to dark theme/i });
    await themeToggle.click();
    await expect(page.locator("html")).toHaveClass(/dark/);

    // Leads CRUD + Search + Convert to Customer
    await page.getByRole("link", { name: /^Leads/ }).click();
    await expect(page).toHaveURL(/\/leads/);
    await page.getByRole("button", { name: /Add Lead/i }).click();

    const suffix = Date.now();
    await page.fill("#firstName", "E2E");
    await page.fill("#lastName", `Prospect${suffix}`);
    await page.fill("#email", `prospect.${suffix}@e2etest.io`);
    await page.fill("#company", `E2E Corp ${suffix}`);
    await page.fill("#estimatedValue", "15000");
    await page.getByRole("button", { name: /Create Lead/i }).click();

    const leadLink = page.getByRole("link", { name: new RegExp(`E2E Prospect${suffix}`) });
    await expect(leadLink).toBeVisible();
    await leadLink.click();

    await expect(page).toHaveURL(/\/leads\/.+/, { timeout: 20_000 });
    await page.getByRole("button", { name: /Convert to Customer/i }).click();
    await page.getByRole("button", { name: /Confirm Conversion/i }).click();
    await expect(page).toHaveURL(/\/customers\/.+/, { timeout: 15_000 });
    await expect(
      page.getByRole("heading", { name: `E2E Corp ${suffix}` })
    ).toBeVisible();

    // Sales Pipeline, Tasks, Follow-ups, Employees, Teams, Analytics, Admin
    for (const [label, urlRegex] of [
      [/Sales Pipeline/i, /\/pipeline/],
      [/^Deals$/i, /\/deals/],
      [/^Tasks/i, /\/tasks/],
      [/Follow-ups/i, /\/follow-ups/],
      [/Employees/i, /\/employees/],
      [/Teams/i, /\/teams/],
      [/^Analytics$/i, /\/analytics/],
      [/Admin Panel/i, /\/admin/],
    ] as const) {
      await page.getByRole("link", { name: label }).first().click();
      await expect(page).toHaveURL(urlRegex);
    }

    await expect(page.getByText("Organization Admin Panel")).toBeVisible();
  });
});
