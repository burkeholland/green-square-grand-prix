import type { ContributionDay, Player, RaceData, World } from "../src/types";
import {
  CAR_COLORS,
  enumerateDates,
  reachedTotalDate,
} from "../src/lib/raceMath.ts";

function hashText(value: string): number {
  let hash = 2166136261;
  for (const character of value) {
    hash ^= character.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function dailyCount(loginHash: number, index: number, date: string): number {
  const weekday = new Date(`${date}T00:00:00.000Z`).getUTCDay();
  const workday = weekday === 0 || weekday === 6 ? 0.18 : 1;
  const burst =
    ((Math.imul(loginHash ^ index, 2654435761) >>> 0) % 1000) / 1000;
  const pulse = Math.sin(index * 0.19 + loginHash * 0.00001) * 0.5 + 0.5;
  const count = Math.floor((burst * 4.8 + pulse * 3.2) * workday);
  const milestone = index > 0 && index % (11 + (loginHash % 9)) === 0 ? 4 : 0;
  return count + milestone;
}

export function createDemoRace(
  logins: string[],
  from: string,
  to: string,
  world: World = "alpine",
): RaceData {
  const dates = enumerateDates(from, to);
  const players: Player[] = logins.map((rawLogin, playerIndex) => {
    const login = rawLogin.trim().toLowerCase();
    const loginHash = hashText(login);
    const days: ContributionDay[] = dates.map((date, dayIndex) => ({
      date,
      count: dailyCount(loginHash + playerIndex * 7919, dayIndex, date),
    }));
    const total = days.reduce((sum, day) => sum + day.count, 0);
    return {
      login,
      avatarUrl: `https://github.com/${encodeURIComponent(login)}.png?size=128`,
      days,
      total,
      reachedTotalAt: reachedTotalDate(days, total, from),
      color: CAR_COLORS[playerIndex % CAR_COLORS.length],
    };
  });

  return {
    players,
    from,
    to,
    world,
    source: "demo",
    generatedAt: new Date().toISOString(),
  };
}
