import type { RaceData, RaceQuery } from "../types";

export class RaceRequestError extends Error {
  code: string;
  invalidLogins: string[];

  constructor(message: string, code: string, invalidLogins: string[] = []) {
    super(message);
    this.name = "RaceRequestError";
    this.code = code;
    this.invalidLogins = invalidLogins;
  }
}

export function raceQueryString(query: RaceQuery): string {
  const params = new URLSearchParams({
    u: query.users.join(","),
    from: query.from,
    to: query.to,
    world: query.world,
  });
  if (query.demo) params.set("demo", "1");
  return params.toString();
}

export function readRaceQuery(search: string): RaceQuery {
  const params = new URLSearchParams(search);
  const users = (params.get("u") ?? "")
    .split(",")
    .map((login) => login.trim())
    .filter(Boolean);
  if (users.length < 1 || users.length > 10) {
    throw new RaceRequestError(
      "This replay link needs between 1 and 10 drivers.",
      "INVALID_REPLAY",
    );
  }
  const from = params.get("from");
  const to = params.get("to");
  if (!from || !to) {
    throw new RaceRequestError(
      "This replay link is missing its date range.",
      "INVALID_REPLAY",
    );
  }
  const world = params.get("world") ?? "alpine";
  if (world !== "alpine") {
    throw new RaceRequestError("This world is not available yet.", "UNKNOWN_WORLD");
  }
  return {
    users,
    from,
    to,
    world,
    demo: ["1", "true"].includes(params.get("demo") ?? ""),
  };
}

export async function fetchRaceData(query: RaceQuery, signal?: AbortSignal): Promise<RaceData> {
  const response = await fetch(`/api/contributions?${raceQueryString(query)}`, {
    signal,
    headers: { Accept: "application/json" },
  });
  const payload = await response.json().catch(() => null);

  if (!response.ok || !payload?.players) {
    throw new RaceRequestError(
      payload?.error?.message ?? "The race could not be loaded.",
      payload?.error?.code ?? "UNKNOWN_ERROR",
      payload?.error?.invalidLogins ?? [],
    );
  }
  return payload as RaceData;
}

export function raceReplayUrl(query: RaceQuery): string {
  return `${window.location.origin}/race?${raceQueryString(query)}`;
}
