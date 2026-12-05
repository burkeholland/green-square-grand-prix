import type { RaceFrame } from "../types";
import { formatNumber } from "../lib/raceMath";
import {
  drawPaperBackdrop,
  drawPaperRace,
  drawPaperSkier,
  drawPaperSkierAt,
  type PaperRaceDebug,
} from "./paperWorld";

interface RaceSceneOptions {
  width: number;
  height: number;
  frame: RaceFrame;
  compact?: boolean;
  runout?: number;
  reducedMotion?: boolean;
  timeMs?: number;
}

export function roundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + width, y, x + width, y + height, r);
  context.arcTo(x + width, y + height, x, y + height, r);
  context.arcTo(x, y + height, x, y, r);
  context.arcTo(x, y, x + width, y, r);
  context.closePath();
}

export function drawRaceScene(
  context: CanvasRenderingContext2D,
  options: RaceSceneOptions,
): PaperRaceDebug | null {
  const { width, height, frame, compact = false, runout = 0, reducedMotion = false, timeMs = 0 } = options;
  context.clearRect(0, 0, width, height);
  return drawPaperRace(context, {
    width, height, frame, runout, reducedMotion, compact, timeMs, formatCount: formatNumber,
  });
}

export function drawLobbyScene(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeMs: number,
  at: "course" | "finish" = "course",
): Record<string, number> | undefined {
  context.clearRect(0, 0, width, height);
  return drawPaperBackdrop(context, { width, height, timeMs, at });
}

/** Draws a paper skier with its skis resting on `bootY`. `bib` is 1-based seat order. */
export function drawSkier(
  context: CanvasRenderingContext2D,
  x: number,
  bootY: number,
  size: number,
  color: string,
  bib: number,
  timeMs = 0,
): void {
  drawPaperSkierAt(context, x, bootY - size * 0.07, size, color, Math.max(0, bib - 1), timeMs);
}

export function drawPodiumSkier(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  color: string,
  bib: number,
): void {
  drawPaperSkier(context, { width, height, color, seat: Math.max(0, bib - 1) });
}

export function drawVideoEndCard(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  winnerLogin: string,
  winnerTotal: number,
  siteUrl: string,
  timeMs: number,
): void {
  drawLobbyScene(context, width, height, timeMs, "finish");
  context.save();
  context.shadowColor = "rgba(40, 60, 110, 0.22)";
  context.shadowOffsetY = width * 0.008;
  context.shadowBlur = width * 0.02;
  context.fillStyle = "#f7f3ea";
  roundedRect(context, width * 0.06, height * 0.24, width * 0.88, height * 0.56, width * 0.02);
  context.fill();
  context.restore();
  context.fillStyle = "#203d4b";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `700 ${Math.round(width * 0.075)}px Georgia, serif`;
  context.fillText("Checkered flag", width / 2, height * 0.35);
  context.font = `700 ${Math.round(width * 0.105)}px Georgia, serif`;
  context.fillText(`@${winnerLogin} wins.`, width / 2, height * 0.48, width * 0.8);
  context.font = `600 ${Math.round(width * 0.036)}px ui-sans-serif, system-ui, sans-serif`;
  context.fillText(`${formatNumber(winnerTotal)} contributions`, width / 2, height * 0.565);
  context.font = `700 ${Math.round(width * 0.032)}px ui-sans-serif, system-ui, sans-serif`;
  context.fillStyle = "#315c69";
  context.fillText(siteUrl.replace(/^https?:\/\//, ""), width / 2, height * 0.75);
}