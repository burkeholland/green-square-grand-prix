import { expect, test, type Locator, type Page } from "@playwright/test";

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
      name: "Race your green squares.",
    }),
  ).toBeVisible();
  await expect(page.getByLabel(/Skier \d GitHub username/)).toHaveCount(4);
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
  await expect(page.getByText("At the start gate")).toBeVisible();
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

test("both skiers descend from the gate, pass without reversing, and ski through the finish", async ({ page }) => {
  const players = [["sprinter", "#e6534f", 8, 0], ["closer", "#347fb7", 0, 12]] as const;
  await page.route("**/api/contributions?**", route => route.fulfill({ json: {
    from: "2026-01-01", to: "2026-01-02", world: "alpine", source: "demo",
    players: players.map(([login, color, first, last]) => ({
      login, color, avatarUrl: "", total: first + last, reachedTotalAt: last ? "2026-01-02" : "2026-01-01",
      days: [{ date: "2026-01-01", count: first }, { date: "2026-01-02", count: last }],
    })),
  } }));
  await page.clock.install();
  await page.goto("/race?u=sprinter,closer&from=2026-01-01&to=2026-01-02&demo=1");
  const canvas = page.getByTestId("race-canvas");
  await expect(canvas).toBeVisible();
  const tips = () => canvas.evaluate((el: HTMLCanvasElement) => {
    const { width, height } = el;
    const ctx = el.getContext("2d")!;
    const pixels = ctx.getImageData(0, 0, width, height).data;
    // The furthest downhill painted part of each silhouette is its curved ski tip.
    return [[230, 83, 79], [52, 127, 183]].map(([r, g, b]) => {
      let x = -1, y = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const col = (i / 4) % width;
        if (col >= x && pixels[i] === r && pixels[i + 1] === g && pixels[i + 2] === b) {
          x = col; y = Math.floor(i / 4 / width);
        }
      }
      if (x < 0) throw new Error("Missing skier");
      return { x: x / width, y: y / height };
    });
  });
  const start = await tips();
  expect(start[0].x).toBeCloseTo(start[1].x, 2);
  expect(start[0].x).toBeLessThan(0.18);
  await page.clock.runFor(3_100);
  const samples = [start];
  for (const ms of [6_000, 10_000, 12_000, 2_000]) {
    await page.clock.fastForward(ms);
    await page.clock.runFor(60);
    samples.push(await tips());
  }
  const [, launch, middle, pass, flag] = samples;
  expect(launch[0].x).toBeGreaterThan(start[0].x + 0.10);
  expect(launch[1].x).toBeGreaterThan(start[1].x + 0.06);
  expect(middle[0].x).toBeGreaterThan(middle[1].x);
  expect(pass[1].x).toBeGreaterThan(pass[0].x);
  for (let i = 1; i < samples.length; i++) {
    for (const lane of [0, 1]) expect(samples[i][lane].x).toBeGreaterThanOrEqual(samples[i - 1][lane].x - 0.002);
  }
  expect(pass[1].x).toBeLessThan(0.94);
  expect(flag[1].x).toBeGreaterThan(0.93);
  expect(flag[1].x).toBeLessThan(0.97);
  for (const lane of [0, 1]) expect(flag[lane].y).toBeGreaterThan(start[lane].y + 0.12);
  await expect(page.getByText("Checkered flag", { exact: true })).toBeVisible();
  await page.clock.fastForward(3_300);
  await expect(page.getByRole("heading", { name: "closer wins." })).toBeVisible();
});

// Read the first row of the folded ivory snowcap, rather than detecting snowflakes
// or the UI. This landmark belongs to the raised summit and moves with it.
function summitX(canvas: Locator) {
  return canvas.evaluate((el: HTMLCanvasElement) => {
    const { width, height } = el;
    const pixels = el.getContext("2d")!.getImageData(0, 0, width, Math.ceil(height * 0.5)).data;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] === 255 && pixels[i + 1] === 244 && pixels[i + 2] === 221) return ((i / 4) % width) / width;
    }
    throw new Error("Missing raised summit");
  });
}

test("the lobby summit travels before setup and stays put when scenery is paused", async ({ page }) => {
  await page.clock.install();
  await page.goto("/");
  const scene = page.locator(".lobby-backdrop");
  const first = await summitX(scene);
  await page.clock.runFor(800);
  expect(first - await summitX(scene)).toBeGreaterThan(0.022);
  await page.getByRole("button", { name: "Pause scenery" }).click();
  const paused = await summitX(scene);
  await page.clock.runFor(500);
  expect(await summitX(scene)).toBe(paused);
  await page.getByRole("button", { name: "Play scenery" }).click();
  await page.clock.runFor(700);
  expect(paused - await summitX(scene)).toBeGreaterThan(0.018);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.getByRole("button", { name: "Play scenery" })).toBeVisible();
  const still = await summitX(scene);
  await page.clock.runFor(500);
  expect(await summitX(scene)).toBe(still);
});

test("the paper peaks slide faster than the near pines and both stop for reduced motion", async ({ page }) => {
  await page.clock.install();
  await page.goto(demoUrl);
  const canvas = page.getByTestId("race-canvas");
  await expect(canvas).toBeVisible();
  const atGate = await summitX(canvas);
  await page.clock.runFor(500);
  expect(atGate - await summitX(canvas)).toBeGreaterThan(0.01);
  await page.clock.runFor(2_700);
  const readStrips = () => canvas.evaluate((el: HTMLCanvasElement) => {
    const { width, height } = el;
    const pixels = el.getContext("2d")!.getImageData(0, 0, width, height).data;
    // Measure silhouettes in the painted image, not renderer offsets.
    const peaks = Array<number>(width).fill(0), pines = Array<number>(width).fill(0);
    for (let i = 0; i < pixels.length; i += 4) {
      const x = (i / 4) % width;
      if (pixels[i] === 174 && pixels[i + 1] === 203 && pixels[i + 2] === 215) peaks[x]++;
      if (pixels[i] === 82 && pixels[i + 1] === 121 && pixels[i + 2] === 133) pines[x]++;
    }
    return [peaks, pines];
  });
  const before = await readStrips();
  await page.clock.runFor(192);
  const after = await readStrips();
  const shifts = before.map((strip, layer) => {
    const width = strip.length;
    let best = -1, shift = 0;
    for (let dx = 0; dx < width * 0.13; dx++) {
      let dot = 0, aa = 0, bb = 0;
      for (let x = 2; x < width * 0.86; x++) {
        const a = strip[x + dx], b = after[layer][x];
        dot += a * b; aa += a * a; bb += b * b;
      }
      const score = dot / Math.sqrt(aa * bb);
      if (score > best) { best = score; shift = dx; }
    }
    return shift / width;
  });
  expect(shifts[1]).toBeGreaterThan(0.002);
  expect(shifts[0]).toBeGreaterThan(shifts[1] * 2);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.runFor(64);
  const still = await readStrips();
  await page.clock.runFor(192);
  expect(await readStrips()).toEqual(still);
  await page.getByRole("button", { name: "Play scenery" }).click();
  await page.clock.runFor(192);
  expect((await readStrips())[0]).not.toEqual(still[0]);
});

test("an empty race offers a new window instead of crowning a winner", async ({ page }) => {
  await page.route("**/api/contributions?**", route => route.fulfill({ json: {
    from: "2026-01-01", to: "2026-01-01", world: "alpine", source: "github",
    players: [{ login: "solo", total: 0, days: [{ date: "2026-01-01", count: 0 }] }],
  } }));
  await page.goto("/race?u=solo&from=2026-01-01&to=2026-01-01");
  await expect(page.getByRole("heading", { name: "No contributions in this window." })).toBeVisible();
  await page.getByRole("button", { name: "Edit the lineup" }).click();
  await expect(page.getByLabel("Skier 1 GitHub username")).toHaveValue("solo");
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

test("the full ten-skier field stays on screen on mobile and reaches the podium", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  for (let index = 5; index <= 10; index += 1) {
    await page.getByRole("button", { name: /Add another skier/ }).click();
    await page.getByLabel(`Skier ${index} GitHub username`).fill(`demo-skier-${index}`);
  }
  await expect(page.getByLabel(/Skier \d+ GitHub username/)).toHaveCount(10);
  await expect(page.getByRole("button", { name: /Add another skier/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Try a demo race" }).click();
  const canvas = page.getByTestId("race-canvas");
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute("aria-label", /demo-skier-10, place \d+, \d+ contributions/);
  expect(await canvas.evaluate((el: HTMLCanvasElement) => {
    const pixels = el.getContext("2d")!.getImageData(0, 0, el.width, el.height).data;
    // Count distinct rows occupied by the skiers' navy trousers (not their badges).
    let runs = 0, prior = false;
    for (let y = 0; y < el.height; y++) {
      let occupied = false;
      for (let i = y * el.width * 4; i < (y + 1) * el.width * 4; i += 4) {
        if (pixels[i] === 36 && pixels[i + 1] === 59 && pixels[i + 2] === 76) { occupied = true; break; }
      }
      if (occupied && !prior) runs++;
      prior = occupied;
    }
    return runs;
  })).toBeGreaterThanOrEqual(10);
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
  await expect(page.getByRole("button", { name: "Edit the lineup" })).toBeVisible();
});
