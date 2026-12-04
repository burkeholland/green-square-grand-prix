import type { RaceData, RaceFrame } from "../types";
import { formatNumber } from "../lib/raceMath";

interface RaceSceneOptions {
  width: number;
  height: number;
  frame: RaceFrame;
  timeMs: number;
  compact?: boolean;
  showLabels?: boolean;
  labelScale?: number;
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

function polygon(
  context: CanvasRenderingContext2D,
  points: Array<[number, number]>,
): void {
  context.beginPath();
  points.forEach(([x, y], index) => {
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
  context.closePath();
}

export function drawPine(
  context: CanvasRenderingContext2D,
  x: number,
  ground: number,
  height: number,
  color = "#173f47",
  snow = true,
): void {
  context.save();
  context.fillStyle = color;
  context.fillRect(x - height * 0.035, ground - height * 0.22, height * 0.07, height * 0.22);
  const bands = [
    { y: 0.92, w: 0.24 },
    { y: 0.68, w: 0.36 },
    { y: 0.44, w: 0.47 },
  ];
  bands.forEach(({ y, w }) => {
    polygon(context, [
      [x, ground - height],
      [x - height * w, ground - height * y],
      [x + height * w, ground - height * y],
    ]);
    context.fill();
  });
  if (snow) {
    context.fillStyle = "rgba(244, 250, 250, 0.82)";
    polygon(context, [
      [x, ground - height],
      [x - height * 0.13, ground - height * 0.74],
      [x, ground - height * 0.79],
      [x + height * 0.13, ground - height * 0.75],
    ]);
    context.fill();
    polygon(context, [
      [x, ground - height * 0.62],
      [x - height * 0.19, ground - height * 0.38],
      [x - height * 0.03, ground - height * 0.44],
      [x + height * 0.19, ground - height * 0.39],
    ]);
    context.fill();
  }
  context.restore();
}

function mountainBand(
  context: CanvasRenderingContext2D,
  width: number,
  top: number,
  bottom: number,
  color: string,
  snowColor: string,
  offset: number,
  peakCount: number,
): void {
  const spacing = width / (peakCount - 1);
  const points: Array<[number, number]> = [[-spacing, bottom]];
  const peaks: Array<{ x: number; y: number; width: number }> = [];
  for (let index = -1; index <= peakCount; index += 1) {
    const x = index * spacing - (offset % spacing);
    const y = top + ((Math.sin(index * 2.1 + offset * 0.004) + 1) / 2) * (bottom - top) * 0.34;
    points.push([x, y]);
    points.push([x + spacing * 0.55, bottom]);
    peaks.push({ x, y, width: spacing });
  }
  points.push([width + spacing, bottom], [-spacing, bottom]);
  polygon(context, points);
  context.fillStyle = color;
  context.fill();

  context.fillStyle = snowColor;
  peaks.forEach((peak) => {
    polygon(context, [
      [peak.x, peak.y],
      [peak.x - peak.width * 0.22, peak.y + (bottom - top) * 0.24],
      [peak.x - peak.width * 0.05, peak.y + (bottom - top) * 0.19],
      [peak.x + peak.width * 0.02, peak.y + (bottom - top) * 0.27],
      [peak.x + peak.width * 0.18, peak.y + (bottom - top) * 0.2],
    ]);
    context.fill();
  });
}

function drawChalet(
  context: CanvasRenderingContext2D,
  x: number,
  ground: number,
  scale: number,
): void {
  context.save();
  context.translate(x, ground);
  context.scale(scale, scale);
  context.fillStyle = "#f6ead7";
  context.fillRect(-57, -68, 114, 68);
  context.fillStyle = "#8a4433";
  context.fillRect(-50, -62, 100, 62);
  polygon(context, [
    [-67, -62],
    [0, -118],
    [67, -62],
  ]);
  context.fillStyle = "#513a3a";
  context.fill();
  polygon(context, [
    [-64, -64],
    [0, -118],
    [64, -64],
    [47, -61],
    [0, -100],
    [-48, -59],
  ]);
  context.fillStyle = "#e8f1ee";
  context.fill();
  context.fillStyle = "#f7ca61";
  context.fillRect(-36, -44, 22, 28);
  context.fillRect(14, -44, 22, 28);
  context.strokeStyle = "#6c3b2d";
  context.lineWidth = 4;
  context.strokeRect(-36, -44, 22, 28);
  context.strokeRect(14, -44, 22, 28);
  context.beginPath();
  context.moveTo(-25, -44);
  context.lineTo(-25, -16);
  context.moveTo(25, -44);
  context.lineTo(25, -16);
  context.stroke();
  context.fillStyle = "#5f3027";
  context.fillRect(19, -106, 13, 33);
  context.fillStyle = "#f8faf8";
  context.beginPath();
  context.arc(25, -117, 8, 0, Math.PI * 2);
  context.arc(33, -125, 7, 0, Math.PI * 2);
  context.arc(43, -121, 6, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawSnow(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeMs: number,
  density = 62,
): void {
  context.save();
  for (let index = 0; index < density; index += 1) {
    const seed = (index * 9781 + 431) % 9973;
    const x = (seed * 0.618 + (timeMs * (0.018 + (index % 5) * 0.003))) % width;
    const y =
      ((seed * 1.731 + (timeMs * (0.024 + (index % 7) * 0.002))) % (height * 1.1)) -
      height * 0.08;
    const radius = 1.1 + (index % 4) * 0.65;
    context.globalAlpha = 0.45 + (index % 3) * 0.17;
    context.fillStyle = "#ffffff";
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

function drawScene(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeMs: number,
  raceProgress: number,
): { trackTop: number; trackBottom: number } {
  const sceneryBottom = Math.max(height * 0.28, 170);
  const trackTop = sceneryBottom * 0.88;
  const trackBottom = height * 0.91;

  context.fillStyle = "#84b8dd";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#b7dce9";
  context.fillRect(0, sceneryBottom * 0.46, width, sceneryBottom * 0.54);

  mountainBand(
    context,
    width,
    sceneryBottom * 0.16,
    sceneryBottom * 0.83,
    "#8eb3cc",
    "#eff6f7",
    raceProgress * width * 0.06,
    8,
  );
  mountainBand(
    context,
    width,
    sceneryBottom * 0.32,
    sceneryBottom,
    "#497e9a",
    "#dcebee",
    raceProgress * width * 0.15,
    11,
  );

  context.fillStyle = "#d8e8e8";
  polygon(context, [
    [0, sceneryBottom * 0.7],
    [width * 0.19, sceneryBottom * 0.62],
    [width * 0.45, sceneryBottom * 0.76],
    [width * 0.68, sceneryBottom * 0.59],
    [width, sceneryBottom * 0.72],
    [width, sceneryBottom + 25],
    [0, sceneryBottom + 25],
  ]);
  context.fill();

  const distantTrees = Math.ceil(width / 34) + 2;
  for (let index = -1; index < distantTrees; index += 1) {
    const parallax = (raceProgress * width * 0.24) % 34;
    const x = index * 34 - parallax;
    drawPine(context, x, sceneryBottom + 24, 52 + (index % 4) * 12, "#214e59", true);
  }

  drawChalet(context, width * 0.81, sceneryBottom + 8, Math.max(0.58, Math.min(1.05, width / 1250)));

  context.fillStyle = "#dfe7e8";
  context.fillRect(0, trackTop, width, trackBottom - trackTop);
  context.fillStyle = "#c9d6d9";
  context.fillRect(0, trackTop + (trackBottom - trackTop) * 0.08, width, trackBottom - trackTop);
  context.strokeStyle = "rgba(112, 145, 157, 0.24)";
  context.lineWidth = 1.2;
  for (let index = 0; index < 26; index += 1) {
    const y = trackTop + 8 + ((index * 97 + raceProgress * 500) % (trackBottom - trackTop));
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width, y);
    context.stroke();
  }

  drawSnow(context, width, height, timeMs, width < 600 ? 30 : 72);
  return { trackTop, trackBottom };
}

function drawFinishLine(
  context: CanvasRenderingContext2D,
  x: number,
  top: number,
  bottom: number,
): void {
  const square = Math.max(12, Math.min(24, (bottom - top) / 14));
  const lineWidth = square;
  const cols = Math.max(1, Math.round(lineWidth / square));
  const rows = Math.ceil((bottom - top) / square);
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      context.fillStyle = (row + col) % 2 === 0 ? "#f8f5ec" : "#25343a";
      context.fillRect(x + col * square, top + row * square, square, square);
    }
  }
  context.fillStyle = "#7b3f35";
  context.fillRect(x - 4, top - 8, 8, bottom - top + 16);
}

export function drawCar(
  context: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  width: number,
  color: string,
  number: number | string,
  timeMs = 0,
  moving = false,
  labelColor = "#ffffff",
): void {
  const scale = width / 120;
  const yBob = moving ? Math.sin(timeMs * 0.025 + number.toString().charCodeAt(0)) * 1.2 * scale : 0;

  context.save();
  context.translate(centerX, centerY + yBob);
  context.scale(scale, scale);

  context.fillStyle = "rgba(21, 42, 48, 0.18)";
  context.beginPath();
  context.ellipse(0, 20, 55, 10, 0, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#343638";
  [-36, 36].forEach((wheelX) => {
    context.beginPath();
    context.arc(wheelX, 15, 18, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#ece3cf";
    context.beginPath();
    context.arc(wheelX, 15, 8, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#69747a";
    context.beginPath();
    context.arc(wheelX, 15, 3, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#343638";
  });

  context.fillStyle = color;
  roundedRect(context, -55, -8, 110, 31, 15);
  context.fill();
  polygon(context, [
    [-35, -6],
    [-18, -29],
    [22, -29],
    [42, -6],
  ]);
  context.fill();

  context.fillStyle = "rgba(255,255,255,0.22)";
  roundedRect(context, -47, -3, 31, 7, 4);
  context.fill();
  context.fillStyle = "#243f46";
  roundedRect(context, -14, -24, 32, 22, 8);
  context.fill();
  context.fillStyle = "#efb27a";
  context.beginPath();
  context.arc(2, -30, 10, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#fff8ec";
  context.beginPath();
  context.arc(2, -34, 10, Math.PI, 0);
  context.fill();
  context.fillStyle = color;
  context.beginPath();
  context.arc(2, -35, 9, Math.PI, 0);
  context.fill();

  context.fillStyle = "#f7efe0";
  context.beginPath();
  context.arc(20, 3, 17, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = color;
  context.beginPath();
  context.arc(20, 3, 13, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = labelColor;
  context.font = "700 14px system-ui, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(String(number), 20, 4);

  context.strokeStyle = "#2f3536";
  context.lineWidth = 4;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(-43, -16);
  context.lineTo(-55, -19);
  context.moveTo(40, -9);
  context.lineTo(54, -13);
  context.stroke();
  context.fillStyle = "#f0cf69";
  context.beginPath();
  context.arc(52, 0, 4, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawMotion(
  context: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  carWidth: number,
  intensity: number,
  timeMs: number,
): void {
  if (intensity <= 0.04) return;
  context.save();
  context.strokeStyle = "rgba(248, 252, 252, 0.72)";
  context.lineWidth = Math.max(1.5, carWidth * 0.018);
  context.lineCap = "round";
  for (let index = 0; index < 3; index += 1) {
    const wobble = Math.sin(timeMs * 0.015 + index * 2.4) * 4;
    const length = carWidth * (0.28 + index * 0.12) * intensity;
    context.beginPath();
    context.moveTo(centerX - carWidth * 0.62 - length, centerY - 8 + index * 8 + wobble);
    context.lineTo(centerX - carWidth * 0.55, centerY - 8 + index * 8 + wobble);
    context.stroke();
  }

  context.fillStyle = "rgba(255, 255, 255, 0.86)";
  for (let index = 0; index < 9; index += 1) {
    const phase = (timeMs * 0.05 + index * 17) % (carWidth * 0.75);
    const spread = (index % 4) * 3 - 4;
    context.beginPath();
    context.arc(
      centerX - carWidth * 0.46 - phase,
      centerY + 13 + spread,
      1.5 + (index % 3),
      0,
      Math.PI * 2,
    );
    context.fill();
  }
  context.restore();
}

function drawLabel(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  username: string,
  rank: number,
  total: number,
  availableLeft: number,
  availableRight: number,
  color: string,
  fontSize: number,
): void {
  const label = `${username}  ·  ${formatNumber(total)}`;
  context.font = `650 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;
  const pillWidth = Math.max(112, context.measureText(label).width + 42);
  const placeLeft = availableRight < pillWidth && availableLeft >= pillWidth;
  const pillX = placeLeft ? x - pillWidth - 10 : x + 10;
  const pillY = y - fontSize * 0.88;
  context.fillStyle = "rgba(251, 249, 242, 0.92)";
  roundedRect(context, pillX, pillY, pillWidth, fontSize * 1.75, fontSize * 0.85);
  context.fill();
  context.strokeStyle = "rgba(36, 63, 70, 0.08)";
  context.lineWidth = 1;
  context.stroke();
  context.fillStyle = color;
  context.beginPath();
  context.arc(pillX + fontSize, pillY + fontSize * 0.88, fontSize * 0.6, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#fffdf8";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `750 ${fontSize * 0.72}px ui-sans-serif, system-ui, sans-serif`;
  context.fillText(String(rank), pillX + fontSize, pillY + fontSize * 0.88 + 0.5);
  context.fillStyle = "#243f46";
  context.textAlign = "left";
  context.font = `650 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;
  context.fillText(
    label,
    pillX + fontSize * 1.8,
    pillY + fontSize * 0.88 + 0.5,
  );
}

export function drawRaceScene(
  context: CanvasRenderingContext2D,
  options: RaceSceneOptions,
): void {
  const {
    width,
    height,
    frame,
    timeMs,
    compact = false,
    showLabels = true,
    labelScale = 1,
  } = options;
  context.clearRect(0, 0, width, height);
  const { trackTop, trackBottom } = drawScene(
    context,
    width,
    height,
    timeMs,
    frame.raceProgress,
  );
  const laneCount = Math.max(1, frame.players.length);
  const laneHeight = (trackBottom - trackTop) / laneCount;
  const finishX = width - Math.max(28, width * 0.038);
  drawFinishLine(context, finishX - 9, trackTop, trackBottom);

  for (let index = 1; index < laneCount; index += 1) {
    const y = trackTop + laneHeight * index;
    context.save();
    context.strokeStyle = "rgba(255, 255, 255, 0.5)";
    context.lineWidth = Math.max(1.2, height * 0.002);
    context.setLineDash([Math.max(10, width * 0.016), Math.max(9, width * 0.013)]);
    context.lineDashOffset = -frame.raceProgress * width * 0.7;
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width - 18, y);
    context.stroke();
    context.restore();
  }

  const carWidth = Math.max(
    compact ? 54 : 38,
    Math.min(width * 0.115, laneHeight * 1.82, compact ? 130 : 124),
  );
  const startX = carWidth * 0.64 + Math.max(14, width * 0.018);
  const travel = Math.max(0, finishX - carWidth * 0.42 - startX);
  const fontSize = Math.min(
    Math.max(8.8, Math.min(14, laneHeight * 0.205)) * labelScale,
    laneHeight * 0.42,
  );

  frame.players
    .slice()
    .sort((a, b) => b.lane - a.lane)
    .forEach((entry) => {
      const laneY = trackTop + laneHeight * (entry.lane + 0.54);
      const normalizedProgress = Math.max(0, Math.min(1, entry.progress));
      const easedProgress = normalizedProgress;
      const centerX = startX + travel * easedProgress;
      const leader = frame.leaderLogin === entry.player.login;
      drawMotion(
        context,
        centerX,
        laneY,
        carWidth,
        Math.min(1, easedProgress * 0.9 + (leader ? 0.22 : 0)),
        timeMs,
      );
      drawCar(
        context,
        centerX,
        laneY,
        carWidth,
        entry.player.color,
        entry.rank,
        timeMs,
        frame.raceProgress > 0 && frame.raceProgress < 1,
      );
      if (showLabels) {
        drawLabel(
          context,
          centerX,
          laneY,
          entry.player.login,
          entry.rank,
          entry.total,
          centerX - carWidth / 2,
          width - centerX - carWidth / 2,
          entry.player.color,
          fontSize,
        );
      }
    });

  const fenceY = height * 0.91;
  context.strokeStyle = "#77513d";
  context.lineWidth = Math.max(5, height * 0.008);
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(0, fenceY);
  context.lineTo(width, fenceY - 4);
  context.moveTo(0, fenceY + height * 0.055);
  context.lineTo(width, fenceY + height * 0.047);
  context.stroke();
  const postSpacing = Math.max(54, width / 16);
  for (let x = 12; x < width; x += postSpacing) {
    context.fillStyle = "#654233";
    context.fillRect(x, fenceY - 7, Math.max(7, width * 0.008), height * 0.09);
    context.fillStyle = "rgba(255,255,255,0.8)";
    context.fillRect(x - 2, fenceY - 10, Math.max(11, width * 0.012), 5);
  }
}

function drawHill(
  context: CanvasRenderingContext2D,
  width: number,
  y: number,
  amplitude: number,
  color: string,
  offset: number,
): void {
  context.beginPath();
  context.moveTo(0, y);
  for (let x = 0; x <= width; x += 20) {
    const wave =
      Math.sin((x + offset) * 0.007) * amplitude +
      Math.sin((x + offset) * 0.013) * amplitude * 0.45;
    context.lineTo(x, y + wave);
  }
  context.lineTo(width, 1000);
  context.lineTo(0, 1000);
  context.closePath();
  context.fillStyle = color;
  context.fill();
}

export function drawLobbyScene(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeMs: number,
): void {
  context.clearRect(0, 0, width, height);
  const sky = context.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#f3b68f");
  sky.addColorStop(0.52, "#f8d6a5");
  sky.addColorStop(1, "#b9cf91");
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);

  context.fillStyle = "rgba(255, 243, 201, 0.9)";
  context.beginPath();
  context.arc(width * 0.82, height * 0.16, Math.max(42, width * 0.045), 0, Math.PI * 2);
  context.fill();

  drawHill(context, width, height * 0.48, height * 0.09, "#b4c28f", width * 0.1);
  drawHill(context, width, height * 0.58, height * 0.11, "#77995f", width * 0.31);
  drawHill(context, width, height * 0.68, height * 0.1, "#527a45", width * 0.55);

  const pathCenter = width * 0.48;
  context.fillStyle = "#d4ad79";
  polygon(context, [
    [pathCenter - width * 0.02, height * 0.57],
    [pathCenter + width * 0.02, height * 0.57],
    [width * 0.75, height],
    [width * 0.18, height],
  ]);
  context.fill();

  const treeScale = Math.max(0.56, Math.min(1.3, width / 1300));
  for (let index = 0; index < 22; index += 1) {
    const x = ((index * 137 + 31) % width);
    const edge = x < width * 0.34 || x > width * 0.69;
    if (!edge) continue;
    const y = height * (0.63 + ((index * 41) % 25) / 100);
    drawPine(context, x, y, (72 + (index % 5) * 16) * treeScale, index % 2 ? "#365f42" : "#47734b", false);
  }

  const chaletScale = Math.max(0.72, Math.min(1.1, width / 1200));
  drawChalet(context, width * 0.78, height * 0.65, chaletScale);

  context.save();
  const drift = Math.sin(timeMs * 0.0004) * 4;
  context.translate(width * 0.88, height * 0.45 + drift);
  context.scale(chaletScale * 0.72, chaletScale * 0.72);
  context.strokeStyle = "#6b4732";
  context.lineWidth = 8;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(0, 90);
  context.lineTo(0, -10);
  context.moveTo(-38, -9);
  context.lineTo(38, -9);
  context.stroke();
  context.rotate(Math.sin(timeMs * 0.0008) * 0.04);
  context.lineWidth = 7;
  context.beginPath();
  context.moveTo(-28, -28);
  context.lineTo(28, 10);
  context.moveTo(28, -28);
  context.lineTo(-28, 10);
  context.stroke();
  context.restore();

  drawFinishLine(context, width * 0.53, height * 0.78, height * 0.84);
}

export function drawPodiumCar(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  color: string,
  place: number,
): void {
  context.clearRect(0, 0, width, height);
  drawCar(context, width / 2, height * 0.62, Math.min(width * 0.85, height * 1.6), color, place);
}

export function drawVideoEndCard(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  winnerLogin: string,
  winnerTotal: number,
  siteUrl: string,
): void {
  context.fillStyle = "#f7f0df";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#3f6f4e";
  context.beginPath();
  context.arc(width * 0.18, height * 0.22, width * 0.21, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#e5b65f";
  context.beginPath();
  context.arc(width * 0.82, height * 0.8, width * 0.24, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#28463b";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `700 ${Math.round(width * 0.075)}px Georgia, serif`;
  context.fillText("A friendly finish.", width / 2, height * 0.35);
  context.font = `700 ${Math.round(width * 0.105)}px Georgia, serif`;
  context.fillText(`@${winnerLogin}`, width / 2, height * 0.48);
  context.font = `600 ${Math.round(width * 0.036)}px ui-sans-serif, system-ui, sans-serif`;
  context.fillText(`${formatNumber(winnerTotal)} contributions`, width / 2, height * 0.565);
  context.font = `700 ${Math.round(width * 0.032)}px ui-sans-serif, system-ui, sans-serif`;
  context.fillStyle = "#3f6f4e";
  context.fillText(siteUrl.replace(/^https?:\/\//, ""), width / 2, height * 0.75);
}
