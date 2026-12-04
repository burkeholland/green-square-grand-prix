import type { ContributionDay, Player, RaceData, RaceFrame } from "../types";

export const CAR_COLORS = [
  "#e6534f",
  "#e9a23b",
  "#4c9b6f",
  "#347fb7",
  "#7c64b4",
  "#d86f9f",
  "#5d9fa4",
  "#c96b3f",
  "#748a42",
  "#5f6fae",
];

const DAY_MS = 86_400_000;
const cumulativeCache = new WeakMap<RaceData, Map<string, number[]>>();

function cumulativeFor(data: RaceData, player: Player): number[] {
  let raceCache = cumulativeCache.get(data);
  if (!raceCache) {
    raceCache = new Map();
    cumulativeCache.set(data, raceCache);
  }
  const cached = raceCache.get(player.login);
  if (cached) return cached;
  const cumulative = cumulativeContributions(player.days);
  raceCache.set(player.login, cumulative);
  return cumulative;
}

export function parseIsoDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("Dates must use YYYY-MM-DD.");
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error("Enter a real calendar date.");
  }
  return date;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(value: string | Date, days: number): string {
  const date = typeof value === "string" ? parseIsoDate(value) : new Date(value);
  date.setUTCDate(date.getUTCDate() + days);
  return toIsoDate(date);
}

export function addYears(value: string, years: number): string {
  const date = parseIsoDate(value);
  date.setUTCFullYear(date.getUTCFullYear() + years);
  return toIsoDate(date);
}

export function enumerateDates(from: string, to: string): string[] {
  const start = parseIsoDate(from).getTime();
  const end = parseIsoDate(to).getTime();
  const dates: string[] = [];

  for (let time = start; time <= end; time += DAY_MS) {
    dates.push(new Date(time).toISOString().slice(0, 10));
  }

  return dates;
}

export function splitDateRange(from: string, to: string): Array<{ from: string; to: string }> {
  const start = parseIsoDate(from);
  const end = parseIsoDate(to);
  if (start > end) {
    throw new Error("The start date must be before the end date.");
  }

  const chunks: Array<{ from: string; to: string }> = [];
  let chunkStart = toIsoDate(start);

  while (parseIsoDate(chunkStart) <= end) {
    const anniversary = addYears(chunkStart, 1);
    const chunkEnd = addDays(anniversary, -1);
    const boundedEnd = parseIsoDate(chunkEnd) > end ? toIsoDate(end) : chunkEnd;
    chunks.push({ from: chunkStart, to: boundedEnd });
    chunkStart = addDays(boundedEnd, 1);
  }

  return chunks;
}

export function formatRange(from: string, to: string): string {
  const formatter = new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  return `${formatter.format(parseIsoDate(from))} - ${formatter.format(parseIsoDate(to))}`;
}

export function formatCompactRange(from: string, to: string): string {
  const start = parseIsoDate(from);
  const end = parseIsoDate(to);
  const sameYear = start.getUTCFullYear() === end.getUTCFullYear();
  const startText = new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: sameYear ? undefined : "numeric",
    timeZone: "UTC",
  }).format(start);
  const endText = new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(end);
  return `${startText} - ${endText}`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en").format(Math.round(value));
}

export function stableRankPlayers(players: Player[]): Player[] {
  const originalOrder = new Map(players.map((player, index) => [player.login, index]));
  return [...players].sort((a, b) => {
    const totalDifference = b.total - a.total;
    if (totalDifference !== 0) return totalDifference;
    const reachedDifference = a.reachedTotalAt.localeCompare(b.reachedTotalAt);
    if (reachedDifference !== 0) return reachedDifference;
    return (originalOrder.get(a.login) ?? 0) - (originalOrder.get(b.login) ?? 0);
  });
}

export function cumulativeContributions(days: ContributionDay[]): number[] {
  let total = 0;
  return days.map((day) => {
    total += day.count;
    return total;
  });
}

export function reachedTotalDate(days: ContributionDay[], total: number, fallback: string): string {
  if (total <= 0) return fallback;
  let current = 0;
  for (const day of days) {
    current += day.count;
    if (current >= total) return day.date;
  }
  return fallback;
}

export function createRaceFrame(data: RaceData, raceProgress: number): RaceFrame {
  const timelineLength = Math.max(...data.players.map((player) => player.days.length), 1);
  const clampedProgress = Math.max(0, Math.min(1, raceProgress));
  const dayPosition = clampedProgress * timelineLength;
  const dayIndex = Math.min(Math.floor(dayPosition), timelineLength - 1);
  const dayFraction =
    clampedProgress >= 1 ? 1 : dayPosition - dayIndex;
  const framePlayers = data.players.map((player, lane) => {
    const cumulative = cumulativeFor(data, player);
    const previous = dayIndex === 0 ? 0 : cumulative[Math.min(dayIndex - 1, cumulative.length - 1)] ?? 0;
    const dayCount = player.days[dayIndex]?.count ?? 0;
    const total = Math.floor(previous + dayCount * dayFraction);
    return { player, total, progress: 0, rank: 0, lane };
  });

  const sortedTotals = [...framePlayers].sort(
    (a, b) => b.total - a.total || a.lane - b.lane,
  );
  if (clampedProgress >= 1) {
    const finalRanks = new Map(
      stableRankPlayers(data.players).map((player, index) => [player.login, index + 1]),
    );
    framePlayers.forEach((entry) => {
      entry.rank = finalRanks.get(entry.player.login) ?? entry.lane + 1;
    });
    sortedTotals.sort((a, b) => a.rank - b.rank);
  } else {
    sortedTotals.forEach((entry, index) => {
      entry.rank = index + 1;
    });
  }

  const leaderTotal = sortedTotals[0]?.total ?? 0;
  framePlayers.forEach((entry) => {
    entry.progress =
      leaderTotal > 0 ? Math.min(1, entry.total / leaderTotal) : 0;
  });

  return {
    players: framePlayers,
    currentDate:
      data.players[0]?.days[dayIndex]?.date ??
      data.to,
    dayIndex,
    raceProgress: clampedProgress,
    leaderLogin: leaderTotal > 0 ? sortedTotals[0].player.login : null,
  };
}

export function finishFrame(data: RaceData): RaceFrame {
  const frame = createRaceFrame(data, 1);
  return {
    ...frame,
    players: frame.players.map((entry) => {
      const total = entry.player.total;
      return { ...entry, total };
    }),
  };
}

export function avatarFallback(login: string): string {
  return `https://github.com/${encodeURIComponent(login)}.png?size=128`;
}
