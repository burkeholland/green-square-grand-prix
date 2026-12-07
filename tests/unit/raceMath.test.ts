import { describe, expect, it } from "vitest";
import {
  addDays,
  contributionLevel,
  createRaceFrame,
  enumerateDates,
  parseIsoDate,
  splitDateRange,
  stableRankPlayers,
} from "../../src/lib/raceMath";
import type { Player, RaceData } from "../../src/types";

function player(
  login: string,
  counts: number[],
  reachedTotalAt = "2026-01-03",
): Player {
  const days = counts.map((count, index) => ({
    date: addDays("2026-01-01", index),
    count,
  }));
  return {
    login,
    avatarUrl: `https://github.com/${login}.png`,
    color: "#39795c",
    days,
    total: counts.reduce((sum, count) => sum + count, 0),
    reachedTotalAt,
  };
}

function race(players: Player[]): RaceData {
  return {
    players,
    from: "2026-01-01",
    to: players[0]?.days.at(-1)?.date ?? "2026-01-01",
    world: "alpine",
    source: "demo",
    generatedAt: "2026-01-04T00:00:00.000Z",
  };
}

describe("date range helpers", () => {
  it("splits long ranges into chunks no longer than one year", () => {
    expect(splitDateRange("2024-01-01", "2026-06-30")).toEqual([
      { from: "2024-01-01", to: "2024-12-31" },
      { from: "2025-01-01", to: "2025-12-31" },
      { from: "2026-01-01", to: "2026-06-30" },
    ]);
  });

  it("handles leap-day anniversaries without skipping a date", () => {
    const chunks = splitDateRange("2020-02-29", "2021-03-01");
    expect(chunks).toEqual([
      { from: "2020-02-29", to: "2021-02-28" },
      { from: "2021-03-01", to: "2021-03-01" },
    ]);
    expect(enumerateDates("2020-02-29", "2021-03-01")).toHaveLength(367);
  });

  it("rejects invalid and reversed dates", () => {
    expect(() => parseIsoDate("2026-02-30")).toThrow();
    expect(() => splitDateRange("2026-03-02", "2026-03-01")).toThrow();
  });
});

describe("race math", () => {
  it("shades days like GitHub, from empty up to the busiest day", () => {
    expect(contributionLevel(0, 20)).toBe(0);
    expect(contributionLevel(1, 20)).toBe(1);
    expect(contributionLevel(6, 20)).toBe(2);
    expect(contributionLevel(20, 20)).toBe(4);
    expect(contributionLevel(3, 0)).toBe(0);
  });
  it("ranks ties by who reached the total first", () => {
    const late = player("late", [1, 1, 2], "2026-01-03");
    const early = player("early", [3, 1, 0], "2026-01-01");
    expect(stableRankPlayers([late, early]).map((entry) => entry.login)).toEqual([
      "early",
      "late",
    ]);
  });

  it("takes the whole course to reach the flag and never loses ground during a pass", () => {
    const data = race([
      player("sprinter", [10, 0, 0]),
      player("closer", [0, 4, 8]),
      player("zero", [0, 0, 0]),
    ]);
    let previous = createRaceFrame(data, 0);
    expect(previous.players.map(p => p.progress)).toEqual([0, 0, 0]);
    for (let tick = 1; tick <= 300; tick++) {
      const next = createRaceFrame(data, tick / 300);
      next.players.forEach((p, i) => {
        expect(p.progress).toBeGreaterThanOrEqual(previous.players[i].progress);
        expect(p.progress - previous.players[i].progress).toBeLessThan(0.01);
        if (tick < 300) expect(p.progress).toBeLessThan(1);
      });
      expect(next.players[2].progress).toBeGreaterThan(previous.players[2].progress);
      expect(next.players[2].total).toBe(0);
      previous = next;
    }
    expect(createRaceFrame(data, 0.4).leaderLogin).toBe("sprinter");
    expect(previous.leaderLogin).toBe("closer");
    expect(previous.players[1].progress).toBe(1);
  });

  it("eases speed across day boundaries instead of lurching", () => {
    const counts = Array.from({ length: 40 }, (_, day) => (day % 3 === 0 ? 12 : 0));
    const data = race([player("bursty", counts), player("steady", counts.map(() => 4))]);
    const steps = 2000;
    let last = createRaceFrame(data, 0).players.map((p) => p.progress);
    let lastSpeed: number[] | null = null;
    for (let tick = 1; tick <= steps; tick++) {
      const now = createRaceFrame(data, tick / steps).players.map((p) => p.progress);
      const speed = now.map((value, i) => (value - last[i]) * steps);
      if (lastSpeed) speed.forEach((v, i) => expect(Math.abs(v - lastSpeed![i])).toBeLessThan(0.05));
      speed.forEach((v) => expect(v).toBeGreaterThan(0.6));
      lastSpeed = speed;
      last = now;
    }
  });

  it("spreads one contribution smoothly through a replay with months of empty dates", () => {
    const data = race([player("solo", [...Array(90).fill(0), 1, ...Array(30).fill(0)])]);
    const mid = createRaceFrame(data, 0.5);
    expect(mid.dayIndex).toBe(90);
    expect(mid.players[0].total).toBe(0);
    expect(mid.players[0].progress).toBeGreaterThan(0.3);
    expect(mid.players[0].progress).toBeLessThan(0.6);
    expect(createRaceFrame(data, 1).players[0]).toMatchObject({ total: 1, progress: 1 });
  });

  it("does not park an opening-day winner at the finish while the field is still racing", () => {
    const data = race([player("sprinter", [10, 0]), player("chaser", [0, 9])]);
    const earlier = createRaceFrame(data, 0.6).players[0];
    const later = createRaceFrame(data, 0.9).players[0];
    expect(earlier.total).toBe(10);
    expect(later.progress).toBeGreaterThan(earlier.progress);
    expect(later.progress).toBeLessThan(1);
  });

  it("keeps zero-contribution players visible with a zero live total", () => {
    const frame = createRaceFrame(
      race([player("nobody", [0, 0, 0]), player("also-nobody", [0, 0, 0])]),
      0.8,
    );
    expect(frame.leaderLogin).toBeNull();
    expect(frame.players.map((entry) => entry.total)).toEqual([0, 0]);
    expect(frame.players.map((entry) => entry.progress)).toEqual([0, 0]);
  });

  it("uses the final tie-breaker when the race reaches 100%", () => {
    const data = race([
      player("slow-tie", [1, 2], "2026-01-02"),
      player("fast-tie", [3, 0], "2026-01-01"),
    ]);
    const frame = createRaceFrame(data, 1);
    expect(frame.players.find((entry) => entry.player.login === "fast-tie")?.rank).toBe(1);
  });

  it("includes the last day and renders a last-day overtake", () => {
    const lateLeader = player("late-leader", [0, 0, 0, 12]);
    const steady = player("steady", [2, 2, 2, 0]);
    const data = race([lateLeader, steady]);
    const beforeFinish = createRaceFrame(data, 0.99);
    const finish = createRaceFrame(data, 1);
    expect(beforeFinish.leaderLogin).toBe("late-leader");
    expect(finish.players.map((entry) => entry.total)).toEqual([12, 6]);
    expect(finish.players[0].progress).toBe(1);
    expect(finish.players[1].progress).toBeLessThan(1);
    expect(finish.players[1].progress).toBeGreaterThan(0.5);
    expect(finish.players.find((entry) => entry.player.login === "late-leader")?.rank).toBe(1);
  });

  it("reports the widest gap of the whole race so the track can zoom once", () => {
    const data = race([player("busy", [9, 9, 9]), player("quiet", [0, 0, 1])]);
    const spread = (f: ReturnType<typeof createRaceFrame>) =>
      Math.max(...f.players.map((p) => p.progress)) - Math.min(...f.players.map((p) => p.progress));
    const max = createRaceFrame(data, 0).maxSpread ?? 0;
    expect(max).toBeGreaterThan(0);
    for (let tick = 0; tick <= 50; tick += 1) {
      const frame = createRaceFrame(data, tick / 50);
      expect(frame.maxSpread).toBe(max);
      expect(spread(frame)).toBeLessThanOrEqual(max + 0.02);
    }
    expect(createRaceFrame(race([player("solo", [1, 2, 3])]), 0.5).maxSpread).toBe(0);
  });
});