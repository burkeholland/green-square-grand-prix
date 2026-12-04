import type { Player, RaceData, RaceQuery, World } from "../src/types";
import {
  CAR_COLORS,
  enumerateDates,
  parseIsoDate,
  reachedTotalDate,
  splitDateRange,
  todayIso,
} from "../src/lib/raceMath.ts";
import { createDemoRace } from "./demo.ts";

interface ContributionCollection {
  contributionCalendar: {
    weeks: Array<{
      contributionDays: Array<{ date: string; contributionCount: number }>;
    }>;
  };
}

interface GithubGraphqlUser {
  login: string;
  avatarUrl: string;
  collection: ContributionCollection;
}

interface GithubProfile {
  login: string;
  avatarUrl: string;
  createdAt: string;
}

interface CacheEntry {
  expiresAt: number;
  value: RaceData;
}

export class RaceApiError extends Error {
  constructor(
    message: string,
    readonly status = 400,
    readonly code = "INVALID_REQUEST",
    readonly invalidLogins: string[] = [],
  ) {
    super(message);
    this.name = "RaceApiError";
  }
}

const cache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 60 * 60 * 1000;
const LOGIN_PATTERN = /^(?!-)(?!.*--)[A-Za-z0-9-]{1,39}(?<!-)$/;
const MAX_USERS_PER_GRAPHQL = 5;
const MAX_GRAPHQL_CONCURRENCY = 3;
const liveRequestWindows = new Map<
  string,
  { count: number; resetsAt: number }
>();

function cacheKey(query: RaceQuery): string {
  return [
    query.users.map((login) => login.toLowerCase()).join(","),
    query.from,
    query.to,
    query.world,
  ].join("|");
}

function readCached(key: string): RaceData | null {
  const entry = cache.get(key);
  if (!entry || entry.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }
  return structuredClone(entry.value);
}

function writeCached(key: string, value: RaceData): void {
  if (cache.size >= 100) {
    const oldest = cache.keys().next().value as string | undefined;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value });
}

function enforceLiveRateLimit(request: Request, query: RaceQuery): void {
  if (query.demo) return;
  const now = Date.now();
  const forwarded = request.headers.get("x-forwarded-for");
  const identity =
    forwarded?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "anonymous";
  const existing = liveRequestWindows.get(identity);
  const window =
    existing && existing.resetsAt > now
      ? existing
      : { count: 0, resetsAt: now + 60_000 };
  window.count += 1;
  liveRequestWindows.set(identity, window);

  if (liveRequestWindows.size > 1_000) {
    for (const [key, value] of liveRequestWindows) {
      if (value.resetsAt <= now) liveRequestWindows.delete(key);
    }
  }
  if (window.count > 6) {
    throw new RaceApiError(
      "Too many live races from this network. Try again in a minute.",
      429,
      "RATE_LIMITED",
    );
  }
}

export function parseRaceQuery(requestUrl: string): RaceQuery {
  const url = new URL(requestUrl);
  const users = Array.from(
    new Set(
      (url.searchParams.get("u") ?? "")
        .split(",")
        .map((login) => login.trim().toLowerCase())
        .filter(Boolean),
    ),
  );

  if (users.length < 1 || users.length > 10) {
    throw new RaceApiError("Add between 1 and 10 GitHub usernames.", 400);
  }

  const invalidSyntax = users.filter((login) => !LOGIN_PATTERN.test(login));
  if (invalidSyntax.length > 0) {
    throw new RaceApiError(
      "One or more GitHub usernames are not valid.",
      400,
      "INVALID_USERS",
      invalidSyntax,
    );
  }

  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  if (!from || !to) {
    throw new RaceApiError("Choose both a start date and an end date.");
  }

  try {
    const start = parseIsoDate(from);
    const end = parseIsoDate(to);
    if (start > end) {
      throw new Error("Start after end.");
    }
    if (end.getTime() > parseIsoDate(todayIso()).getTime()) {
      throw new Error("Future end date.");
    }
  } catch {
    throw new RaceApiError("Choose a valid date range that ends today or earlier.");
  }

  const worldParam = url.searchParams.get("world") || "alpine";
  if (worldParam !== "alpine") {
    throw new RaceApiError("That world is not available yet.", 400, "UNKNOWN_WORLD");
  }

  return {
    users,
    from,
    to,
    world: worldParam as World,
    demo: ["1", "true"].includes(url.searchParams.get("demo") ?? ""),
  };
}

function graphQlQuery(logins: string[]): string {
  const parameters = logins
    .map((_, index) => `$login${index}: String!`)
    .join(", ");
  const fields = logins
    .map(
      (_, index) => `
        player${index}: user(login: $login${index}) {
          login
          avatarUrl(size: 128)
          collection: contributionsCollection(from: $from, to: $to) {
            contributionCalendar {
              weeks {
                contributionDays {
                  date
                  contributionCount
                }
              }
            }
          }
        }`,
    )
    .join("\n");

  return `query RaceContributions(${parameters}, $from: DateTime!, $to: DateTime!) {
    ${fields}
  }`;
}

function profileQuery(logins: string[]): string {
  const parameters = logins
    .map((_, index) => `$login${index}: String!`)
    .join(", ");
  const fields = logins
    .map(
      (_, index) => `
        player${index}: user(login: $login${index}) {
          login
          avatarUrl(size: 128)
          createdAt
        }`,
    )
    .join("\n");
  return `query RaceProfiles(${parameters}) { ${fields} }`;
}

async function postGraphql<T>(
  query: string,
  variables: Record<string, string>,
  token: string,
): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(25_000),
    });

    if (!response.ok) {
      const detail = await response.text();
      const rateLimited =
        response.status === 429 ||
        response.headers.get("x-ratelimit-remaining") === "0" ||
        Boolean(response.headers.get("retry-after")) ||
        /rate limit/i.test(detail);
      if (rateLimited && attempt < 2) {
        await waitForGithubRetry(response, attempt);
        continue;
      }
      throw new RaceApiError(
        rateLimited
          ? "GitHub is rate limiting race data. Try again in a few minutes."
          : "GitHub could not return contribution data.",
        502,
        rateLimited ? "GITHUB_RATE_LIMIT" : "GITHUB_API_ERROR",
      );
    }

    const payload = (await response.json()) as {
      data?: T;
      errors?: Array<{ message: string; type?: string }>;
    };
    if (payload.errors?.length) {
      const rateLimited = payload.errors.some(
        (error) => error.type === "RATE_LIMITED" || /rate limit/i.test(error.message),
      );
      if (rateLimited && attempt < 2) {
        await waitForGithubRetry(response, attempt);
        continue;
      }
      throw new RaceApiError(
        rateLimited
          ? "GitHub is rate limiting race data. Try again in a few minutes."
          : "GitHub returned incomplete contribution data. Please try again.",
        502,
        rateLimited ? "GITHUB_RATE_LIMIT" : "GITHUB_API_ERROR",
      );
    }
    if (!payload.data) {
      throw new RaceApiError(
        "GitHub could not return contribution data.",
        502,
        "GITHUB_API_ERROR",
      );
    }
    return payload.data;
  }
  throw new RaceApiError(
    "GitHub is rate limiting race data. Try again in a few minutes.",
    502,
    "GITHUB_RATE_LIMIT",
  );
}

async function waitForGithubRetry(response: Response, attempt: number): Promise<void> {
  const retryAfter = Number(response.headers.get("retry-after"));
  const delay = Number.isFinite(retryAfter) && retryAfter > 0
    ? Math.min(retryAfter * 1000, 5_000)
    : 700 * 2 ** attempt;
  await new Promise<void>((resolve) => setTimeout(resolve, delay));
}

async function queryGithub(
  logins: string[],
  from: string,
  to: string,
  token: string,
): Promise<Record<string, GithubGraphqlUser | null>> {
  const combined: Record<string, GithubGraphqlUser | null> = {};
  for (let offset = 0; offset < logins.length; offset += MAX_USERS_PER_GRAPHQL) {
    const batch = logins.slice(offset, offset + MAX_USERS_PER_GRAPHQL);
    const variables: Record<string, string> = {
      from: `${from}T00:00:00Z`,
      to: `${to}T23:59:59Z`,
    };
    batch.forEach((login, index) => {
      variables[`login${index}`] = login;
    });
    const data = await postGraphql<Record<string, GithubGraphqlUser | null>>(
      graphQlQuery(batch),
      variables,
      token,
    );
    batch.forEach((_, index) => {
      combined[`player${offset + index}`] = data[`player${index}`] ?? null;
    });
    if (offset + MAX_USERS_PER_GRAPHQL < logins.length) {
      await new Promise<void>((resolve) => setTimeout(resolve, 75));
    }
  }
  return combined;
}

async function queryGithubProfiles(
  logins: string[],
  token: string,
): Promise<Record<string, GithubProfile | null>> {
  const combined: Record<string, GithubProfile | null> = {};
  for (let offset = 0; offset < logins.length; offset += MAX_USERS_PER_GRAPHQL) {
    const batch = logins.slice(offset, offset + MAX_USERS_PER_GRAPHQL);
    const variables: Record<string, string> = {};
    batch.forEach((login, index) => {
      variables[`login${index}`] = login;
    });
    const data = await postGraphql<Record<string, GithubProfile | null>>(
      profileQuery(batch),
      variables,
      token,
    );
    batch.forEach((_, index) => {
      combined[`player${offset + index}`] = data[`player${index}`] ?? null;
    });
    if (offset + MAX_USERS_PER_GRAPHQL < logins.length) {
      await new Promise<void>((resolve) => setTimeout(resolve, 75));
    }
  }
  return combined;
}

function missingLogins(
  logins: string[],
  result: Record<string, GithubGraphqlUser | GithubProfile | null>,
): string[] {
  return logins.filter((_, index) => !result[`player${index}`]);
}

async function mapConcurrent<T, R>(
  values: T[],
  concurrency: number,
  transform: (value: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(values.length);
  let nextIndex = 0;
  const workers = Array.from(
    { length: Math.min(concurrency, Math.max(values.length, 1)) },
    async () => {
      while (nextIndex < values.length) {
        const index = nextIndex;
        nextIndex += 1;
        results[index] = await transform(values[index]);
      }
    },
  );
  await Promise.all(workers);
  return results;
}

function assertUsersExist(
  logins: string[],
  result: Record<string, GithubGraphqlUser | GithubProfile | null>,
): void {
  const invalidLogins = missingLogins(logins, result);
  if (invalidLogins.length > 0) {
    throw new RaceApiError(
      `GitHub could not find ${invalidLogins.join(", ")}.`,
      404,
      "USERS_NOT_FOUND",
      invalidLogins,
    );
  }
}

export async function loadRaceData(
  query: RaceQuery,
  token: string | undefined,
): Promise<RaceData> {
  if (query.demo) return createDemoRace(query.users, query.from, query.to, query.world);
  if (!token) {
    throw new RaceApiError(
      "Live GitHub data is not configured. Try the demo race while setup is completed.",
      503,
      "GITHUB_TOKEN_MISSING",
    );
  }

  const key = cacheKey(query);
  const cached = readCached(key);
  if (cached) return cached;

  const dayMap = new Map<string, Map<string, number>>();
  const profiles = new Map<
    string,
    Pick<GithubGraphqlUser, "login" | "avatarUrl">
  >();
  const expectedDates = enumerateDates(query.from, query.to);
  let contributionStart = query.from;

  query.users.forEach((login) => dayMap.set(login.toLowerCase(), new Map()));

  const initialChunks = splitDateRange(query.from, query.to);
  if (initialChunks.length > 4) {
    const profileData = await queryGithubProfiles(query.users, token);
    assertUsersExist(query.users, profileData);
    query.users.forEach((login, index) => {
      const profile = profileData[`player${index}`]!;
      profiles.set(login, { login: profile.login, avatarUrl: profile.avatarUrl });
    });
    const oldestAccount = query.users
      .map((_, index) => profileData[`player${index}`]!.createdAt.slice(0, 10))
      .sort()[0];
    if (oldestAccount > contributionStart) contributionStart = oldestAccount;
  }

  const chunks =
    contributionStart <= query.to ? splitDateRange(contributionStart, query.to) : [];
  const chunkResults = await mapConcurrent(chunks, MAX_GRAPHQL_CONCURRENCY, (chunk) =>
    queryGithub(query.users, chunk.from, chunk.to, token),
  );

  for (const data of chunkResults) {
    assertUsersExist(query.users, data);
    query.users.forEach((login, index) => {
      const profile = data[`player${index}`]!;
      profiles.set(login.toLowerCase(), {
        login: profile.login,
        avatarUrl: profile.avatarUrl,
      });
      const counts = dayMap.get(login.toLowerCase())!;
      for (const week of profile.collection.contributionCalendar.weeks) {
        for (const day of week.contributionDays) {
          counts.set(day.date, (counts.get(day.date) ?? 0) + day.contributionCount);
        }
      }
    });
  }

  const players: Player[] = query.users.map((requestedLogin, index) => {
    const lookup = requestedLogin.toLowerCase();
    const profile = profiles.get(lookup);
    const days = expectedDates.map((date) => ({
      date,
      count: dayMap.get(lookup)?.get(date) ?? 0,
    }));
    const total = days.reduce((sum, day) => sum + day.count, 0);
    return {
      login: profile?.login ?? requestedLogin,
      avatarUrl:
        profile?.avatarUrl ??
        `https://github.com/${encodeURIComponent(requestedLogin)}.png?size=128`,
      days,
      total,
      reachedTotalAt: reachedTotalDate(days, total, query.from),
      color: CAR_COLORS[index],
    };
  });

  const race: RaceData = {
    players,
    from: query.from,
    to: query.to,
    world: query.world,
    source: "github",
    generatedAt: new Date().toISOString(),
  };
  writeCached(key, race);
  return structuredClone(race);
}

function jsonResponse(body: unknown, status: number, cacheControl?: string): Response {
  const headers: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
  };
  if (cacheControl) headers["Cache-Control"] = cacheControl;
  return new Response(JSON.stringify(body), { status, headers });
}

export async function handleContributionsRequest(
  request: Request,
  token: string | undefined,
): Promise<Response> {
  try {
    const query = parseRaceQuery(request.url);
    enforceLiveRateLimit(request, query);
    const race = await loadRaceData(query, token);
    return jsonResponse(
      race,
      200,
      query.demo
        ? "private, max-age=0"
        : "public, max-age=300, s-maxage=3600, stale-while-revalidate=300",
    );
  } catch (error) {
    if (error instanceof RaceApiError) {
      return jsonResponse(
        {
          error: {
            code: error.code,
            message: error.message,
            invalidLogins: error.invalidLogins,
          },
        },
        error.status,
      );
    }
    console.error("Unexpected contribution request failure", error);
    return jsonResponse(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "The race could not be loaded. Please try again.",
          invalidLogins: [],
        },
      },
      500,
    );
  }
}
