import { test, expect } from "@playwright/test";

test("risk map communicates privacy and offers a reporting form", async ({ page }) => {
  await page.goto("/map");
  await expect(page.getByRole("heading", { name: "Community safety map" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Report an unsafe place" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Time of day" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Category", exact: true })).toBeVisible();
  await expect(page.getByText("Not an emergency service.")).toBeVisible();
});
