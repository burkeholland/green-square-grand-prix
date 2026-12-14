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
  await page.route("**/api/contributions?**", route =>
    route.request().url().includes("demo=1")
      ? route.continue()
      : route.fulfill({ status: 503, json: { error: {
        code: "GITHUB_TOKEN_MISSING",
        message: "Live GitHub data is not configured. Try the demo race while setup is completed.",
      } } }),
  );
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: "Race your green squares.",
    }),
  ).toBeVisible();
  await expect(page.getByLabel(/Train \d GitHub username/)).toHaveCount(2);
  await expect(page.getByLabel("Train 1 GitHub username")).toHaveValue("");
  await expect(page.getByLabel("Train 2 GitHub username")).toHaveValue("");
  await expect(page.getByLabel("From", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Custom" }).click();
  await expect(page.getByLabel("From", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Last 30 days" }).click();
  await expect(page.getByLabel("From", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Start the race" }).click();
  await expect(page.getByText("Enter a GitHub username.")).toBeVisible();
  await page.getByLabel("Train 1 GitHub username").fill("octocat");
  await page.getByRole("button", { name: "Start the race" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Live GitHub data is not configured" }),
  ).toBeVisible();
  await page.getByLabel("Train 1 GitHub username").fill("");
  await page.getByRole("button", { name: "Try a demo race" }).click();
  await expect(page.getByTestId("race-canvas")).toBeVisible();
  await expect(page).toHaveURL(/u=octocat%2Ctorvalds%2Cgaearon%2Csindresorhus.*demo=1/);
});

test("train picker suggests GitHub users and fills the row from the keyboard", async ({ page }) => {
  const searches: string[] = [];
  await page.route("**/api/users?**", route => {
    searches.push(new URL(route.request().url()).searchParams.get("q") ?? "");
    return route.fulfill({ json: { users: [
      { login: "octocat", name: "The Octocat", avatarUrl: "" },
      { login: "octo-dev", name: "Octo Dev", avatarUrl: "" },
      { login: "octomom", name: null, avatarUrl: "" },
    ] } });
  });
  await page.goto("/");
  await page.getByLabel("Train 1 GitHub username").fill("octocat");
  const input = page.getByLabel("Train 2 GitHub username");
  await input.pressSequentially("oct");
  const options = page.getByRole("listbox", { name: "GitHub users" }).getByRole("option");
  await expect(options).toHaveText(["octo-devOcto Dev", "octomom"]);
  expect(searches.at(-1)).toBe("oct");
  await input.press("ArrowDown");
  await input.press("ArrowDown");
  await expect(options.nth(1)).toHaveAttribute("aria-selected", "true");
  await input.press("Enter");
  await expect(input).toHaveValue("octomom");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(page.getByTestId("race-canvas")).toHaveCount(0);

  await input.fill("oc");
  await page.getByRole("option", { name: /octo-dev/ }).click();
  await expect(input).toHaveValue("octo-dev");
  await input.pressSequentially("x");
  await expect(page.getByRole("option").first()).toBeVisible();
  await input.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
});

test("a real-time race lasts 30 seconds and keeps the canvas on screen", async ({ page }) => {
  const start = Date.now();
  await page.goto(demoUrl);
  await expect(page.getByTestId("race-canvas")).toBeVisible();
  await expect(page.locator(".countdown")).toBeVisible();
  await expect(page.locator(".square-row")).toHaveCount(4);
  await expect(page.locator(".square-row").first().locator("rect")).not.toHaveCount(0);
  await expect(page.getByLabel("Mute race sounds")).toBeVisible();
  await page.waitForTimeout(4_000);
  await expect(page.locator(".countdown")).toHaveCount(0);
  const beforeMute = Number.parseInt(
    (await page.getByRole("progressbar", { name: "Race progress" }).getAttribute("aria-valuenow")) ?? "0",
    10,
  );
  await page.getByLabel("Mute race sounds").click();
  await expect
    .poll(async () =>
      Number.parseInt(
        (await page.getByRole("progressbar", { name: "Race progress" }).getAttribute("aria-valuenow")) ?? "0",
        10,
      ),
    )
    .toBeGreaterThanOrEqual(beforeMute);
  await expect(page.getByTestId("finish-screen")).toBeVisible({ timeout: 38_000 });
  expect(Date.now() - start).toBeGreaterThan(32_000);
  expect(Date.now() - start).toBeLessThan(38_000);
});

type Racer = { login: string; x: number; y: number; world: number; shown: number; rank: number };
type Layers = Record<"sky" | "far" | "mid" | "near" | "course" | "bank", number>;

const readRacers = (canvas: Locator) =>
  canvas.evaluate((el) => JSON.parse((el as HTMLCanvasElement).dataset.racers ?? "[]") as Racer[]);
const readLayers = (canvas: Locator) =>
  canvas.evaluate((el) => JSON.parse((el as HTMLCanvasElement).dataset.layers ?? "{}") as Layers);

test("trains leave the station together, trade the lead without sliding back, and all cross the line", async ({ page }) => {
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
  await expect.poll(async () => (await readRacers(canvas)).length).toBe(2);
  const width = (await canvas.boundingBox())!.width;
  const byLogin = (racers: Racer[]) => Object.fromEntries(racers.map((r) => [r.login, r]));

  const start = byLogin(await readRacers(canvas));
  expect(start.sprinter.shown).toBeCloseTo(start.closer.shown, 3);
  await page.clock.runFor(3_100);
  const samples = [start];
  for (const ms of [6_000, 9_000, 10_000]) {
    await page.clock.fastForward(ms);
    await page.clock.runFor(1_500);
    samples.push(byLogin(await readRacers(canvas)));
  }
  // Coast through the runout in small steps and keep the last frame drawn before results replace the race.
  let finishX = Number.NaN;
  for (let step = 0; step < 40 && (await canvas.count()); step++) {
    const frame = await canvas
      .evaluate((el) => {
        const { racers, finish } = (el as HTMLCanvasElement).dataset;
        return { racers: JSON.parse(racers ?? "[]") as Racer[], finish: Number(finish) };
      }, undefined, { timeout: 1_000 })
      .catch(() => null);
    if (!frame?.racers.length) break;
    samples.push(byLogin(frame.racers));
    finishX = frame.finish;
    await page.clock.runFor(250);
  }
  const [, launch, middle, pass] = samples;
  const flag = samples[samples.length - 1];
  expect(launch.sprinter.shown).toBeGreaterThan(start.sprinter.shown);
  expect(middle.sprinter.rank).toBe(1);
  expect(middle.sprinter.shown).toBeGreaterThan(middle.closer.shown);
  expect(pass.closer.rank).toBe(1);
  expect(pass.closer.shown).toBeGreaterThan(pass.sprinter.shown);
  for (let i = 1; i < samples.length; i++) {
    for (const login of ["sprinter", "closer"]) {
      expect(samples[i][login].shown).toBeGreaterThanOrEqual(samples[i - 1][login].shown - 1e-3);
      expect(samples[i][login].x).toBeGreaterThan(0);
      expect(samples[i][login].x).toBeLessThan(width);
    }
  }
  for (const login of ["sprinter", "closer"]) expect(flag[login].x).toBeGreaterThan(finishX);
  await expect(page.getByRole("heading", { name: "closer wins." })).toBeVisible({ timeout: 10_000 });
});

test("the lobby mountains drift, and stop when scenery is paused", async ({ page }) => {
  await page.clock.install();
  await page.goto("/");
  const scene = page.locator(".lobby-backdrop");
  await expect.poll(async () => (await readLayers(scene)).far ?? -1).toBeGreaterThanOrEqual(0);
  const first = (await readLayers(scene)).far;
  await page.clock.runFor(800);
  expect((await readLayers(scene)).far).toBeGreaterThan(first);
  await page.getByRole("button", { name: "Pause scenery" }).click();
  const paused = (await readLayers(scene)).far;
  await page.clock.runFor(500);
  expect((await readLayers(scene)).far).toBe(paused);
  await page.getByRole("button", { name: "Play scenery" }).click();
  await page.clock.runFor(700);
  expect((await readLayers(scene)).far).toBeGreaterThan(paused);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.getByRole("button", { name: "Play scenery" })).toBeVisible();
  const still = (await readLayers(scene)).far;
  await page.clock.runFor(500);
  expect((await readLayers(scene)).far).toBe(still);
});

test("far paper mountains slide faster than near ones, and freeze for reduced motion", async ({ page }) => {
  await page.clock.install();
  await page.goto(demoUrl);
  const canvas = page.getByTestId("race-canvas");
  await expect(canvas).toBeVisible();
  await page.clock.runFor(3_100);
  await page.clock.runFor(4_000);
  const before = await readLayers(canvas);
  await page.clock.runFor(1_000);
  const after = await readLayers(canvas);
  const moved = Object.fromEntries(
    Object.keys(after).map((k) => [k, after[k as keyof Layers] - before[k as keyof Layers]]),
  ) as Layers;
  expect(moved.course).toBeGreaterThan(0);
  expect(moved.near).toBeGreaterThan(moved.course);
  expect(moved.mid).toBeGreaterThan(moved.near);
  expect(moved.far).toBeGreaterThan(moved.mid);
  expect(moved.bank).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.runFor(64);
  const still = await readLayers(canvas);
  await page.clock.runFor(500);
  const frozen = await readLayers(canvas);
  for (const k of ["sky", "far", "mid", "near", "bank"] as const) expect(frozen[k]).toBe(still[k]);
  await page.getByRole("button", { name: "Play scenery" }).click();
  await page.clock.runFor(500);
  expect((await readLayers(canvas)).far).toBeGreaterThan(still.far);
});
test("an empty race offers a new window instead of crowning a winner", async ({ page }) => {
  await page.route("**/api/contributions?**", route => route.fulfill({ json: {
    from: "2026-01-01", to: "2026-01-01", world: "alpine", source: "github",
    players: [{ login: "solo", total: 0, days: [{ date: "2026-01-01", count: 0 }] }],
  } }));
  await page.goto("/race?u=solo&from=2026-01-01&to=2026-01-01");
  await expect(page.getByRole("heading", { name: "No contributions in this window." })).toBeVisible();
  await page.getByRole("button", { name: "Edit the lineup" }).click();
  await expect(page.getByLabel("Train 1 GitHub username")).toHaveValue("solo");
});

test("finish exposes standings, replay links, and the 1200x630 card", async ({
  page,
  request,
}) => {
  await finishRace(page);
  await expect(page.getByRole("heading", { name: /wins\./ })).toBeVisible();
  await expect(page.getByLabel("Remaining finishers")).toBeVisible();
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByRole("button", { name: "Link copied" })).toBeVisible();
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
  await page.getByRole("button", { name: "Share video" }).click();
  const dialog = page.getByRole("dialog", { name: "Share video" });
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "Make video" }).click();
  await expect(dialog.locator("video")).toBeVisible({ timeout: 120_000 });
  const vertical = await dialog.locator("video").evaluate(async (node) => {
    const video = node as HTMLVideoElement;
    const blob = await (await fetch(video.src)).blob();
    return { bytes: blob.size, type: blob.type };
  });
  expect(vertical.bytes).toBeGreaterThan(20_000);
  expect(vertical.type).toMatch(/^video\/(mp4|webm)$/);

  await dialog.getByRole("radio", { name: "Square" }).click();
  await dialog.getByRole("button", { name: "Make video" }).click();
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
  await page.getByRole("button", { name: "Share video" }).click();
  const dialog = page.getByRole("dialog", { name: "Share video" });
  await dialog.getByRole("button", { name: "Make video" }).click();
  await expect(dialog.locator("video")).toBeVisible({ timeout: 70_000 });
  await expect(dialog.getByRole("button", { name: "Download" })).toBeVisible();
});

test("the full ten-train field stays on screen on mobile and reaches the podium", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  for (let index = 1; index <= 10; index += 1) {
    if (index > 2) await page.getByRole("button", { name: "Add train" }).click();
    await page.getByLabel(`Train ${index} GitHub username`).fill(`demo-skier-${index}`);
  }
  await expect(page.getByLabel(/Train \d+ GitHub username/)).toHaveCount(10);
  await expect(page.getByRole("button", { name: "Add train" })).toHaveCount(0);
  await page.getByRole("button", { name: "Try a demo race" }).click();
  const canvas = page.getByTestId("race-canvas");
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute("aria-label", /demo-skier-10, place \d+, \d+ contributions/);
  await page.waitForTimeout(12_000);
  const box = (await canvas.boundingBox())!;
  const field = await readRacers(canvas);
  expect(field).toHaveLength(10);
  for (const r of field) {
    expect(r.x).toBeGreaterThan(0);
    expect(r.x).toBeLessThan(box.width);
    expect(r.y).toBeGreaterThan(0);
    expect(r.y).toBeLessThan(box.height);
  }
  for (let i = 0; i < field.length; i++) {
    for (let j = i + 1; j < field.length; j++) {
      expect(Math.hypot(field[i].x - field[j].x, field[i].y - field[j].y)).toBeGreaterThan(6);
    }
  }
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
  await expect(page.getByRole("button", { name: "Share video" })).toBeVisible();
});

test("invalid replay links expose a recoverable error", async ({ page }) => {
  await page.goto("/race?u=octocat&world=alpine");
  await expect(page.getByRole("heading", { name: "We couldn’t start this race." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit the lineup" })).toBeVisible();
});
