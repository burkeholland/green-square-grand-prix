export type World = "alpine";

export interface ContributionDay {
  date: string;
  count: number;
}

export interface Player {
  login: string;
  avatarUrl: string;
  total: number;
  days: ContributionDay[];
  reachedTotalAt: string;
  color: string;
}

export interface RaceData {
  players: Player[];
  from: string;
  to: string;
  world: World;
  source: "github" | "demo";
  generatedAt: string;
}

export interface RaceFramePlayer {
  player: Player;
  total: number;
  progress: number;
  speed: number;
  rank: number;
  lane: number;
}

export interface RaceFrame {
  players: RaceFramePlayer[];
  currentDate: string;
  dayIndex: number;
  raceProgress: number;
  leaderLogin: string | null;
  /** Widest progress gap between first and last place at any moment of the race. */
  maxSpread?: number;
}

export interface RaceQuery {
  users: string[];
  from: string;
  to: string;
  world: World;
  demo?: boolean;
}

export type VideoFormat = "vertical" | "square";
