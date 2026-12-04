import { describe, expect, it } from "vitest";
import {
  addDays,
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
  it("ranks ties by who reached the total first", () => {
    const late = player("late", [1, 1, 2], "2026-01-03");
    const early = player("early", [3, 1, 0], "2026-01-01");
    expect(stableRankPlayers([late, early]).map((entry) => entry.login)).toEqual([
      "early",
      "late",
    ]);
  });

  it("keeps every non-leader inside the normalized track", () => {
    const data = race([
      player("leader", [4, 4, 4]),
      player("steady", [2, 2, 2]),
      player("zero", [0, 0, 0]),
    ]);
    const frame = createRaceFrame(data, 0.72);
    expect(frame.players[0].progress).toBe(1);
    expect(frame.players[1].progress).toBeGreaterThan(0);
    expect(frame.players[1].progress).toBeLessThan(1);
    expect(frame.players[2].progress).toBe(0);
    expect(frame.players.every((entry) => entry.progress >= 0 && entry.progress <= 1)).toBe(true);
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
    expect(finish.players.map((entry) => entry.progress)).toEqual([1, 0.5]);
    expect(finish.players.find((entry) => entry.player.login === "late-leader")?.rank).toBe(1);
  });
});
