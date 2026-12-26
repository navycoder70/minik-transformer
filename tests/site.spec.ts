import { test, expect } from "@playwright/test";
test("train, inspect, export and reload", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator("#status")).toContainText("Hazır");
  await expect(page.locator("#choices button")).toHaveCount(5);
  await expect(page.locator("#attention>div")).toHaveCount(5);
  await page.waitForTimeout(380);
  if (process.env.SHOTS)
    await page.screenshot({ path: "docs/demo.png", fullPage: true });
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.click("#download"),
  ]);
  await page.fill("#text", "a b c\na b d\na b e\na b c\na b e");
  await page.selectOption("#steps", "100");
  await page.click("#train");
  await expect(page.locator("#step")).toContainText("100");
  await expect(page.locator("#status")).toContainText("Hazır");
  await page.setInputFiles("#file", (await file.path())!);
  await expect(page.locator("#step")).toContainText("300");
  await page.fill("#prompt", "mavi");
  await page.click("#run");
  await expect(page.locator("#output")).toContainText("mavi");
});
test("mobile English", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 840 });
  await page.goto("./?lang=en");
  await expect(page.locator("#status")).toContainText("Ready");
  await page.click("#guide");
  await expect(page.locator("dialog")).toBeVisible();
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
