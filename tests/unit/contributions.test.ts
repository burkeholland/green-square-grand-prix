import { afterEach, describe, expect, it, vi } from "vitest";
import {
  handleContributionsRequest,
  loadRaceData,
  parseRaceQuery,
  RaceApiError,
} from "../../server/contributions";
import { createDemoRace } from "../../server/demo";
import type { RaceQuery } from "../../src/types";

function graphQlPlayer(login: string, date: string, count: number) {
  return {
    login,
    avatarUrl: `https://github.com/${login}.png`,
    collection: {
      contributionCalendar: {
        weeks: [{ contributionDays: [{ date, contributionCount: count }] }],
      },
    },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("race query validation", () => {
  it("accepts 10 unique users and preserves order", () => {
    const users = Array.from({ length: 10 }, (_, index) => `skier-${index}`);
    const query = parseRaceQuery(
      `https://example.test/api/contributions?u=${users.join(",")}&from=2026-01-01&to=2026-01-02`,
    );
    expect(query.users).toEqual(users);
  });

  it("deduplicates GitHub usernames without case collisions", () => {
    const query = parseRaceQuery(
      "https://example.test/api/contributions?u=Alice,alice,ALICE&from=2026-01-01&to=2026-01-02",
    );
    expect(query.users).toEqual(["alice"]);
  });

  it("rejects syntax-invalid users with a field-level list", () => {
    expect(() =>
      parseRaceQuery(
        "https://example.test/api/contributions?u=valid-user,bad_name&from=2026-01-01&to=2026-01-02",
      ),
    ).toThrowError(RaceApiError);
  });

  it("rejects future and reversed ranges", () => {
    expect(() =>
      parseRaceQuery(
        "https://example.test/api/contributions?u=octocat&from=2026-02-02&to=2026-02-01",
      ),
    ).toThrow();
    expect(() =>
      parseRaceQuery(
        "https://example.test/api/contributions?u=octocat&from=2999-01-01&to=2999-02-01",
      ),
    ).toThrow();
  });
});

describe("GitHub contribution loading", () => {
  it("returns an explicit setup error when the token is absent", async () => {
    const request = new Request(
      "https://example.test/api/contributions?u=octocat&from=2026-01-01&to=2026-01-02",
    );
    const response = await handleContributionsRequest(request, undefined);
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      error: { code: "GITHUB_TOKEN_MISSING" },
    });
  });

  it("splits requests, combines day counts, and caches for one hour", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as {
        variables: Record<string, string>;
      };
      return new Response(
        JSON.stringify({
          data: {
            player0: graphQlPlayer("cache-alpha", body.variables.from.slice(0, 10), 2),
            player1: graphQlPlayer("cache-beta", body.variables.from.slice(0, 10), 1),
          },
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    const query: RaceQuery = {
      users: ["cache-alpha", "cache-beta"],
      from: "2020-01-01",
      to: "2021-06-30",
      world: "alpine",
    };
    const first = await loadRaceData(query, "test-token");
    const second = await loadRaceData(query, "test-token");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(second.players.map((entry) => entry.total)).toEqual([4, 2]);
    expect(first.players[0].days).toHaveLength(547);
    expect(second).not.toBe(first);
  });

  it("reports every missing GitHub user", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            data: { player0: graphQlPlayer("found", "2026-01-01", 2), player1: null },
          }),
          { status: 200 },
        ),
      ),
    );
    await expect(
      loadRaceData(
        {
          users: ["found", "missing-user"],
          from: "2026-01-01",
          to: "2026-01-01",
          world: "alpine",
        },
        "test-token",
      ),
    ).rejects.toMatchObject({
      code: "USERS_NOT_FOUND",
      invalidLogins: ["missing-user"],
    });
  });

  it("keeps ten-user GraphQL payloads below GitHub gateway limits", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as {
        variables: Record<string, string>;
      };
      const data: Record<string, ReturnType<typeof graphQlPlayer>> = {};
      Object.entries(body.variables)
        .filter(([key]) => key.startsWith("login"))
        .forEach(([key, login]) => {
          data[`player${key.slice(5)}`] = graphQlPlayer(login, "2026-01-01", 1);
        });
      return new Response(JSON.stringify({ data }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const users = Array.from({ length: 10 }, (_, index) => `batch-${index}`);
    const data = await loadRaceData(
      {
        users,
        from: "2026-01-01",
        to: "2026-01-01",
        world: "alpine",
      },
      "test-token",
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(data.players).toHaveLength(10);
    expect(data.players.map((entry) => entry.total)).toEqual(Array(10).fill(1));
  });

  it("retries a transient GitHub secondary rate limit", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response("secondary rate limit", {
          status: 403,
          headers: { "Retry-After": "0.01" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              player0: graphQlPlayer("retry-user", "2026-01-01", 3),
            },
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);
    const data = await loadRaceData(
      {
        users: ["retry-user"],
        from: "2026-01-01",
        to: "2026-01-01",
        world: "alpine",
      },
      "test-token",
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(data.players[0].total).toBe(3);
  });

  it("loads long-range chunks concurrently without exceeding the GitHub-safe limit", async () => {
    let active = 0;
    let maxActive = 0;
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as {
        query: string;
        variables: Record<string, string>;
      };
      if (body.query.includes("query RaceProfiles")) {
        return new Response(
          JSON.stringify({
            data: {
              player0: {
                login: "parallel-one",
                avatarUrl: "https://github.com/parallel-one.png",
                createdAt: "2008-01-01T00:00:00Z",
              },
              player1: {
                login: "parallel-two",
                avatarUrl: "https://github.com/parallel-two.png",
                createdAt: "2008-01-01T00:00:00Z",
              },
            },
          }),
        );
      }
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, 15));
      active -= 1;
      return new Response(
        JSON.stringify({
          data: {
            player0: graphQlPlayer(
              "parallel-one",
              body.variables.from.slice(0, 10),
              2,
            ),
            player1: graphQlPlayer(
              "parallel-two",
              body.variables.from.slice(0, 10),
              1,
            ),
          },
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    const data = await loadRaceData(
      {
        users: ["parallel-one", "parallel-two"],
        from: "2020-01-01",
        to: "2025-12-31",
        world: "alpine",
      },
      "test-token",
    );
    expect(fetchMock).toHaveBeenCalledTimes(7);
    expect(maxActive).toBeGreaterThan(1);
    expect(maxActive).toBeLessThanOrEqual(3);
    expect(data.players.map((entry) => entry.total)).toEqual([12, 6]);
  });
});

describe("demo data", () => {
  it("is deterministic and always supports the full ten-skier lineup", () => {
    const users = Array.from({ length: 10 }, (_, index) => `demo-${index}`);
    const first = createDemoRace(users, "2026-01-01", "2026-01-04");
    const second = createDemoRace(users, "2026-01-01", "2026-01-04");
    expect(first.players).toEqual(second.players);
    expect(first.players).toHaveLength(10);
    expect(first.players.every((entry) => entry.days.length === 4)).toBe(true);
    expect(new Set(first.players.map((entry) => entry.color)).size).toBe(10);
  });
});
