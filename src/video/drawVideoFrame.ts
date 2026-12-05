import { drawSkier, drawLobbyScene, drawRaceScene, drawVideoEndCard, roundedRect } from "../canvas/alpine";
import { createRaceFrame, formatCompactRange, formatNumber, stableRankPlayers } from "../lib/raceMath";
import type { RaceData } from "../types";

const INTRO_END = 2.4;
const RACE_END = 13.2;
const PODIUM_END = 16.2;
export const VIDEO_DURATION_SECONDS = 18;

function fitText(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  startSize: number,
  family = "Georgia, serif",
): number {
  let size = startSize;
  do {
    context.font = `700 ${size}px ${family}`;
    size -= 2;
  } while (context.measureText(text).width > maxWidth && size > 22);
  return Math.max(size + 2, 22);
}

function drawBadge(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  context.fillStyle = "rgba(255, 250, 237, 0.94)";
  roundedRect(context, x, y, width, height, height / 2);
  context.fill();
  context.fillStyle = "#3e6748";
  context.font = `800 ${Math.round(height * 0.34)}px ui-sans-serif, system-ui, sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, x + width / 2, y + height / 2 + 1);
}

function drawIntro(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  data: RaceData,
  timeMs: number,
): void {
  drawLobbyScene(context, width, height, timeMs);
  const cardWidth = width * 0.82;
  const cardX = (width - cardWidth) / 2;
  const cardY = height * 0.15;
  const cardHeight = Math.min(height * 0.48, 650);
  context.save();
  context.shadowColor = "rgba(40, 60, 110, 0.22)";
  context.shadowOffsetY = width * 0.008;
  context.shadowBlur = width * 0.02;
  context.fillStyle = "#f7f3ea";
  roundedRect(context, cardX, cardY, cardWidth, cardHeight, width * 0.02);
  context.fill();
  context.restore();

  drawBadge(context, "A FRIENDLY RACE", cardX + cardWidth * 0.32, cardY + 52, cardWidth * 0.36, 48);
  context.fillStyle = "#29493a";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `700 ${Math.round(width * 0.087)}px Georgia, serif`;
  context.fillText("Green Square", width / 2, cardY + cardHeight * 0.34);
  context.font = `700 ${Math.round(width * 0.103)}px Georgia, serif`;
  context.fillText("Grand Prix", width / 2, cardY + cardHeight * 0.5);
  context.fillStyle = "#6f7f6f";
  context.font = `650 ${Math.round(width * 0.031)}px ui-sans-serif, system-ui, sans-serif`;
  context.fillText(
    `${data.players.length} ${data.players.length === 1 ? "skier" : "skiers"} · ${formatCompactRange(data.from, data.to)}`,
    width / 2,
    cardY + cardHeight * 0.7,
  );
  const first = data.players[0];
  context.fillStyle = "#f4f1ea";
  context.beginPath();
  context.moveTo(0, height * 0.74);
  context.bezierCurveTo(width * 0.35, height * 0.75, width * 0.69, height * 0.90, width, height * 0.94);
  context.lineTo(width, height);
  context.lineTo(0, height);
  context.fill();
  drawSkier(context, width * 0.62, height * 0.89, width * 0.34, first.color, 1, timeMs);
  if (data.players[1]) drawSkier(context, width * 0.25, height * 0.81, width * 0.23, data.players[1].color, 2, timeMs);
}

function drawRace(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  data: RaceData,
  raceTime: number,
): void {
  const racingTime = RACE_END - INTRO_END - 1.15;
  const progress = Math.min(1, raceTime / racingTime);
  const frame = createRaceFrame(data, progress);
  drawRaceScene(context, {
    width,
    height,
    frame,
    runout: Math.min(1, Math.max(0, (raceTime - racingTime) / 1.05)),
    timeMs: raceTime * 1000,
  });

  context.fillStyle = "rgba(247, 243, 234, 0.94)";
  context.fillRect(0, 0, width, Math.max(104, height * 0.09));
  context.fillStyle = "rgba(40, 60, 110, 0.14)";
  context.fillRect(0, Math.max(104, height * 0.09), width, 3);
  context.fillStyle = "#203d4b";
  context.textAlign = "left";
  context.textBaseline = "middle";
  const titleSize = Math.round(width * 0.036);
  context.font = `700 ${titleSize}px ui-sans-serif, system-ui, sans-serif`;
  context.fillText("GREEN SQUARE GRAND PRIX", width * 0.055, height * 0.046);
  context.textAlign = "right";
  context.font = `600 ${Math.round(width * 0.028)}px ui-sans-serif, system-ui, sans-serif`;
  const date = new Date(`${frame.currentDate}T00:00:00Z`);
  context.fillText(
    new Intl.DateTimeFormat("en", {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(date),
    width * 0.945,
    height * 0.046,
  );
  context.fillStyle = "rgba(32, 61, 75, 0.14)";
  context.fillRect(width * 0.055, height * 0.077, width * 0.89, 4);
  context.fillStyle = "#2c655e";
  context.fillRect(width * 0.055, height * 0.077, width * 0.89 * progress, 4);
}

function drawPodium(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  data: RaceData,
  timeMs: number,
): void {
  drawLobbyScene(context, width, height, timeMs, "finish");
  const winner = stableRankPlayers(data.players);
  const podium = [winner[1], winner[0], winner[2]].filter(Boolean);
  const baseY = height * 0.83;
  const skierWidth = Math.min(width * 0.29, 310);
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "#203d4b";
  context.font = `700 ${Math.round(width * 0.07)}px Georgia, serif`;
  context.fillText("The podium.", width / 2, height * 0.13);
  context.font = `650 ${Math.round(width * 0.027)}px ui-sans-serif, system-ui, sans-serif`;
  context.fillText(formatCompactRange(data.from, data.to), width / 2, height * 0.2);

  podium.forEach((player, index) => {
    const place = winner.findIndex((entry) => entry.login === player.login) + 1;
    const column = width * (index + 0.58) / (podium.length + 0.16);
    const blockHeight = place === 1 ? height * 0.25 : place === 2 ? height * 0.18 : height * 0.145;
    const blockY = baseY - blockHeight;
    const plateHeight = Math.max(66, skierWidth * 0.27);
    const plateTop = blockY - plateHeight;
    const bootY = plateTop - skierWidth * 0.78 * 0.06;
    context.fillStyle = place === 1 ? "#f2b84b" : place === 2 ? "#7cb7e6" : "#e98b6d";
    roundedRect(context, column - skierWidth * 0.47, blockY, skierWidth * 0.94, blockHeight, 14);
    context.fill();
    drawSkier(context, column, bootY, skierWidth * 0.78, player.color, data.players.indexOf(player) + 1);
    context.fillStyle = "#f7f3ea";
    roundedRect(
      context,
      column - skierWidth * 0.43,
      plateTop,
      skierWidth * 0.86,
      plateHeight,
      10,
    );
    context.fill();
    context.fillStyle = "#29493a";
    const loginSize = fitText(
      context,
      `@${player.login}`,
      skierWidth * 0.76,
      Math.round(width * 0.034),
      "ui-sans-serif, system-ui, sans-serif",
    );
    context.font = `800 ${loginSize}px ui-sans-serif, system-ui, sans-serif`;
    context.fillText(`@${player.login}`, column, plateTop + plateHeight * 0.32, skierWidth * 0.78);
    context.fillStyle = "#315b6a";
    context.font = `800 ${Math.round(width * 0.022)}px ui-sans-serif, system-ui, sans-serif`;
    context.fillText(formatNumber(player.total), column, plateTop + plateHeight * 0.73);
    context.fillStyle = "rgba(32, 61, 75, 0.88)";
    context.font = `700 ${Math.round(width * 0.06)}px Georgia, serif`;
    context.fillText(String(place), column, blockY + blockHeight * 0.58);
  });
}

export function drawVideoFrame(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  data: RaceData,
  elapsedSeconds: number,
): void {
  const elapsed = Math.max(0, Math.min(VIDEO_DURATION_SECONDS, elapsedSeconds));
  if (elapsed < INTRO_END) {
    drawIntro(context, width, height, data, elapsed * 1000);
  } else if (elapsed < RACE_END) {
    drawRace(context, width, height, data, elapsed - INTRO_END);
  } else if (elapsed < PODIUM_END) {
    drawPodium(context, width, height, data, elapsed * 1000);
  } else {
    const ranked = stableRankPlayers(data.players);
    drawVideoEndCard(
      context,
      width,
      height,
      ranked[0].login,
      ranked[0].total,
      window.location.origin,
      elapsed * 1000,
    );
  }
}
