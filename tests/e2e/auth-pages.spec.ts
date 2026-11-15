import { expect, test } from "@playwright/test";

test("registration and login pages contain accessible forms", async ({ page }) => {
  await page.goto("/signup");
  await expect(page.getByRole("heading", { name: /create your personal safezone account/i })).toBeVisible();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();
  await page.goto("/login");
  await expect(page.getByLabel("Email or username")).toBeVisible();
});

test("password reset page does not submit without a token", async ({ page }) => {
  await page.goto("/reset-password");
  await expect(page.getByText(/missing reset token/i)).toBeVisible();
  await expect(page.getByRole("button", { name: "Reset password" })).toBeDisabled();
});
