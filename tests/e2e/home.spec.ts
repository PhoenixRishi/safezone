import { expect, test } from "@playwright/test";

test("clearly marks this preview as not an emergency service", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /safer communities start/i })).toBeVisible();
  await expect(page.getByText("Emergency alerts are not active yet.")).toBeVisible();
  await expect(page.getByRole("link", { name: "112" })).toHaveAttribute("href", "tel:112");
});

test("security headers exist", async ({ request }) => {
  const response = await request.get("/");
  expect(response.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(response.headers()["x-content-type-options"]).toBe("nosniff");
});
