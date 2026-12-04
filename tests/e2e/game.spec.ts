import { expect, test, type Page } from "@playwright/test";

const demoUrl =
  "/race?u=burkeholland%2Coctocat%2Csindresorhus%2Ctorvalds&from=2026-01-01&to=2026-12-03&world=alpine&demo=1";

async function finishRace(page: Page) {
  await page.goto(demoUrl);
  await expect(page.getByTestId("race-canvas")).toBeVisible();
  await page.getByRole("button", { name: "Skip to finish" }).click({ timeout: 10_000 });
  await expect(page.getByTestId("finish-screen")).toBeVisible();
}

test("lobby validates live setup and runs an explicit demo", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: "Your green squares. Now with horsepower.",
    }),
  ).toBeVisible();
  await expect(page.getByLabel(/Driver \d GitHub username/)).toHaveCount(4);
  await page.getByRole("button", { name: "Start the race" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Live GitHub data is not configured" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Try a demo race" }).click();
  await expect(page.getByTestId("race-canvas")).toBeVisible();
  await expect(page).toHaveURL(/demo=1/);
});

test("a real-time race lasts 30 seconds and keeps the canvas on screen", async ({ page }) => {
  const start = Date.now();
  await page.goto(demoUrl);
  await expect(page.getByTestId("race-canvas")).toBeVisible();
  await expect(page.getByText("Ready your engines")).toBeVisible();
  await expect(page.getByLabel("Mute race sounds")).toBeVisible();
  await page.waitForTimeout(4_000);
  const beforeMute = Number.parseInt(
    (await page.locator(".race-header-progress > span").innerText()).replace("%", ""),
    10,
  );
  await page.getByLabel("Mute race sounds").click();
  await expect
    .poll(async () =>
      Number.parseInt(
        (await page.locator(".race-header-progress > span").innerText()).replace("%", ""),
        10,
      ),
    )
    .toBeGreaterThanOrEqual(beforeMute);
  await expect(page.getByTestId("finish-screen")).toBeVisible({ timeout: 38_000 });
  expect(Date.now() - start).toBeGreaterThan(32_000);
  expect(Date.now() - start).toBeLessThan(38_000);
});

test("finish exposes standings, replay links, and the 1200x630 card", async ({
  page,
  request,
}) => {
  await finishRace(page);
  await expect(page.getByRole("heading", { name: /wins\./ })).toBeVisible();
  await expect(page.getByLabel("Remaining finishers")).toBeVisible();
  await page.getByRole("button", { name: "Share", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Share the finish" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText("1200 × 630", { exact: true })).toBeVisible();
  await sheet.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(sheet.getByRole("button", { name: "Copied" })).toBeVisible();
  const response = await request.get(
    "/api/card?u=burkeholland%2Coctocat%2Csindresorhus%2Ctorvalds&from=2026-01-01&to=2026-12-03&world=alpine&demo=1",
  );
  expect(response.ok()).toBeTruthy();
  expect(response.headers()["content-type"]).toMatch(/^image\//);
  const cardBody = await response.body();
  expect(cardBody.subarray(1, 4).toString("ascii")).toBe("PNG");
  expect(cardBody.readUInt32BE(16)).toBe(1200);
  expect(cardBody.readUInt32BE(20)).toBe(630);
  expect(cardBody.byteLength).toBeGreaterThan(20_000);
  const defaultCard = await request.get("/og-default.png");
  expect(defaultCard.ok()).toBeTruthy();
  expect(defaultCard.headers()["content-type"]).toBe("image/png");
});

test("browser studio renders both video formats", async ({ page }) => {
  test.setTimeout(240_000);
  await finishRace(page);
  await page.getByRole("button", { name: /Create share video/ }).click();
  const dialog = page.getByRole("dialog", { name: "Make the race replay." });
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "Create vertical video" }).click();
  await expect(dialog.locator("video")).toBeVisible({ timeout: 120_000 });
  const vertical = await dialog.locator("video").evaluate(async (node) => {
    const video = node as HTMLVideoElement;
    const blob = await (await fetch(video.src)).blob();
    return { bytes: blob.size, type: blob.type };
  });
  expect(vertical.bytes).toBeGreaterThan(20_000);
  expect(vertical.type).toMatch(/^video\/(mp4|webm)$/);

  await dialog.getByRole("radio", { name: /Social feed/ }).click();
  await dialog.getByRole("button", { name: "Create square video" }).click();
  await expect(dialog.locator("video")).toBeVisible({ timeout: 120_000 });
  const square = await dialog.locator("video").evaluate(async (node) => {
    const video = node as HTMLVideoElement;
    const blob = await (await fetch(video.src)).blob();
    return { bytes: blob.size, type: blob.type };
  });
  expect(square.bytes).toBeGreaterThan(20_000);
  expect(square.type).toBe(vertical.type);
});

test("video studio falls back to WebM without WebCodecs", async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    Object.defineProperty(window, "VideoEncoder", {
      configurable: true,
      value: undefined,
    });
  });
  await finishRace(page);
  await page.getByRole("button", { name: /Create share video/ }).click();
  const dialog = page.getByRole("dialog", { name: "Make the race replay." });
  await dialog.getByRole("button", { name: "Create vertical video" }).click();
  await expect(dialog.locator("video")).toBeVisible({ timeout: 70_000 });
  await expect(dialog.getByRole("button", { name: "Download .webm" })).toBeVisible();
});

test("the full ten-driver grid reaches the podium", async ({ page }) => {
  await page.goto("/");
  for (let index = 5; index <= 10; index += 1) {
    await page.getByRole("button", { name: /Add another driver/ }).click();
    await page.getByLabel(`Driver ${index} GitHub username`).fill(`demo-driver-${index}`);
  }
  await expect(page.getByLabel(/Driver \d+ GitHub username/)).toHaveCount(10);
  await expect(page.getByRole("button", { name: /Add another driver/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Try a demo race" }).click();
  await expect(page.getByTestId("race-canvas")).toBeVisible();
  await page.getByRole("button", { name: "Skip to finish" }).click({ timeout: 10_000 });
  await expect(page.getByLabel("Remaining finishers").locator("li")).toHaveCount(7);
});

test("mobile lobby and finish avoid horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const lobbyWidth = await page.evaluate(() => ({
    client: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  expect(lobbyWidth.scroll).toBeLessThanOrEqual(lobbyWidth.client);
  await expect(page.getByRole("button", { name: "Try a demo race" })).toBeVisible();
  await finishRace(page);
  const finishWidth = await page.evaluate(() => ({
    client: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  expect(finishWidth.scroll).toBeLessThanOrEqual(finishWidth.client);
  await expect(page.getByRole("button", { name: /Create share video/ })).toBeVisible();
});

test("invalid replay links expose a recoverable error", async ({ page }) => {
  await page.goto("/race?u=octocat&world=alpine");
  await expect(page.getByRole("heading", { name: "We couldn’t start this race." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit the grid" })).toBeVisible();
});
