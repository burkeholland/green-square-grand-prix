import { drawCar, drawLobbyScene, drawRaceScene, drawVideoEndCard, roundedRect } from "../canvas/alpine";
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
  context.fillStyle = "rgba(36, 68, 87, 0.16)";
  context.fillRect(0, 0, width, height);
  const cardWidth = width * 0.82;
  const cardX = (width - cardWidth) / 2;
  const cardY = height * 0.15;
  const cardHeight = Math.min(height * 0.48, 650);
  context.fillStyle = "rgba(245, 251, 252, 0.94)";
  roundedRect(context, cardX, cardY, cardWidth, cardHeight, width * 0.032);
  context.fill();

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
    `${data.players.length} drivers · ${formatCompactRange(data.from, data.to)}`,
    width / 2,
    cardY + cardHeight * 0.7,
  );
  const first = data.players[0];
  drawCar(context, width * 0.52, height * 0.73, width * 0.36, first.color, 1);
  if (data.players[1]) drawCar(context, width * 0.23, height * 0.82, width * 0.25, data.players[1].color, 2);
}

function drawRace(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  data: RaceData,
  raceTime: number,
  timeMs: number,
): void {
  const racingTime = RACE_END - INTRO_END - 0.65;
  const progress = Math.min(1, raceTime / racingTime);
  const frame = createRaceFrame(data, progress);
  drawRaceScene(context, {
    width,
    height,
    frame,
    runout: Math.min(1, Math.max(0, (raceTime - racingTime) / 0.4)),
    timeMs,
    showLabels: true,
    artScale: 3,
  });

  context.fillStyle = "rgba(35, 68, 75, 0.76)";
  context.fillRect(0, 0, width, Math.max(104, height * 0.09));
  context.fillStyle = "#fffaf0";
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
  context.fillStyle = "rgba(255, 255, 255, 0.28)";
  context.fillRect(width * 0.055, height * 0.077, width * 0.89, 4);
  context.fillStyle = "#f2cb6c";
  context.fillRect(width * 0.055, height * 0.077, width * 0.89 * progress, 4);
}

function drawPodium(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  data: RaceData,
  timeMs: number,
): void {
  drawLobbyScene(context, width, height, timeMs);
  context.fillStyle = "rgba(27, 57, 78, 0.48)";
  context.fillRect(0, 0, width, height);
  const winner = stableRankPlayers(data.players);
  const podium = [winner[1], winner[0], winner[2]].filter(Boolean);
  const baseY = height * 0.83;
  const carWidth = Math.min(width * 0.29, 310);
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "#fffaf0";
  context.font = `700 ${Math.round(width * 0.07)}px Georgia, serif`;
  context.fillText("The podium.", width / 2, height * 0.13);
  context.font = `650 ${Math.round(width * 0.027)}px ui-sans-serif, system-ui, sans-serif`;
  context.fillText(formatCompactRange(data.from, data.to), width / 2, height * 0.2);

  podium.forEach((player, index) => {
    const place = winner.findIndex((entry) => entry.login === player.login) + 1;
    const column = width * (index + 0.58) / (podium.length + 0.16);
    const blockHeight = place === 1 ? height * 0.25 : place === 2 ? height * 0.18 : height * 0.145;
    const blockY = baseY - blockHeight;
    const plateHeight = Math.max(66, carWidth * 0.27);
    const plateTop = blockY - plateHeight;
    const carY = plateTop - carWidth * 0.78 * 0.23;
    context.fillStyle = place === 1 ? "#335c68" : "#597b89";
    roundedRect(context, column - carWidth * 0.47, blockY, carWidth * 0.94, blockHeight, 14);
    context.fill();
    drawCar(context, column, carY, carWidth * 0.78, player.color, data.players.indexOf(player) + 1, timeMs);
    context.fillStyle = "#f2f8f9";
    roundedRect(
      context,
      column - carWidth * 0.43,
      plateTop,
      carWidth * 0.86,
      plateHeight,
      10,
    );
    context.fill();
    context.fillStyle = "#29493a";
    const loginSize = fitText(
      context,
      `@${player.login}`,
      carWidth * 0.76,
      Math.round(width * 0.034),
      "ui-sans-serif, system-ui, sans-serif",
    );
    context.font = `800 ${loginSize}px ui-sans-serif, system-ui, sans-serif`;
    context.fillText(`@${player.login}`, column, plateTop + plateHeight * 0.32, carWidth * 0.78);
    context.fillStyle = "#315b6a";
    context.font = `800 ${Math.round(width * 0.022)}px ui-sans-serif, system-ui, sans-serif`;
    context.fillText(formatNumber(player.total), column, plateTop + plateHeight * 0.73);
    context.fillStyle = "#fff6e6";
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
    drawRace(context, width, height, data, elapsed - INTRO_END, elapsed * 1000);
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
    );
  }
}
