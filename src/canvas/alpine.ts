import type { RaceFrame } from "../types";
import { formatNumber } from "../lib/raceMath";
import { racerBody, wheelCenters } from "../lib/racerArt";
import { ridges } from "../lib/alpineArt";

interface RaceSceneOptions {
  width: number;
  height: number;
  frame: RaceFrame;
  timeMs: number;
  compact?: boolean;
  showLabels?: boolean;
  artScale?: number;
  runout?: number;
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
  context.fillRect(x - height * 0.035, ground - height * 0.26, height * 0.07, height * 0.26);
  const bands = [
    { tip: 1, y: 0.54, w: 0.17 },
    { tip: 0.79, y: 0.32, w: 0.24 },
    { tip: 0.59, y: 0.14, w: 0.31 },
  ];
  bands.forEach(({ tip, y, w }) => {
    context.beginPath();
    context.moveTo(x, ground - height * tip);
    context.quadraticCurveTo(x - height * w * 0.3, ground - height * (tip + y) / 2, x - height * w, ground - height * y);
    context.quadraticCurveTo(x - height * w * 0.16, ground - height * (y - 0.09), x + height * w, ground - height * (y + 0.03));
    context.quadraticCurveTo(x + height * w * 0.38, ground - height * (tip + y) / 2, x, ground - height * tip);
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

let ridgePaths: Path2D[] | undefined;

function drawRidges(ctx: CanvasRenderingContext2D, width: number, height: number, travel: number) {
  const paths = ridgePaths ??= ridges.map(([, d]) => new Path2D(d));
  const panorama = Math.max(width, height * 1.75);
  ctx.save();
  ctx.translate((width - panorama) * 0.5, 0);
  ctx.scale(panorama / 1200, height / 190);
  ctx.translate(-travel * 19, 0);
  ridges.forEach(([color], i) => {
    if (i === 2) ctx.translate(-travel * 36, 0);
    ctx.fillStyle = color;
    ctx.fill(paths[i]);
  });
  ctx.restore();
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
  context.fillStyle = "#af594d";
  context.fillRect(-50, -62, 100, 62);
  polygon(context, [
    [-67, -62],
    [0, -118],
    [67, -62],
  ]);
  context.fillStyle = "#65484a";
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
  context.fillStyle = "#694c47";
  roundedRect(context, -9, -34, 18, 34, 8);
  context.fill();
  context.fillStyle = "#e8c99a";
  context.fillRect(2, -18, 3, 3);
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

function drawGondola(context: CanvasRenderingContext2D, width: number, height: number, progress: number) {
  const left = width * 0.43;
  const span = width - left;
  context.strokeStyle = "#597887";
  context.lineWidth = Math.max(1, Math.min(2.4, height * 0.005));
  context.beginPath();
  context.moveTo(left, 0);
  context.lineTo(width, height * 0.39);
  context.stroke();
  const t = 0.31 + progress * 0.48;
  context.save();
  context.translate(left + span * t, height * 0.39 * t);
  const scale = Math.min(width / 780, height / 390, 1.5);
  context.scale(scale, scale);
  context.fillStyle = "#44606b";
  context.fillRect(-1.5, 0, 3, 10);
  context.fillStyle = "#db7667";
  roundedRect(context, -14, 9, 28, 19, 6);
  context.fill();
  context.fillStyle = "#d9eff1";
  roundedRect(context, -11, 12, 9, 8, 2);
  context.fill();
  roundedRect(context, 1, 12, 9, 8, 2);
  context.fill();
  context.restore();
}

function drawAlpineValley(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress: number,
): void {
  const sky = context.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#83b4ce");
  sky.addColorStop(0.7, "#dcebef");
  sky.addColorStop(1, "#f5fbfb");
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#f4faf6";
  context.beginPath();
  context.arc(width * 0.70, height * 0.24, Math.min(width * 0.08, height * 0.12), 0, Math.PI * 2);
  context.fill();
  drawRidges(context, width, height, progress);
  drawGondola(context, width, height, progress);
  drawHill(context, width, height * 0.78, height * 0.034, "#c2dae1", 51, height);
  const spacing = Math.max(18, Math.min(44, width * 0.038));
  for (let i = 0; i < Math.ceil(width / spacing) + 6; i++) {
    const x = (i - 1 + 0.37 * Math.sin(i * 2.13)) * spacing - progress * spacing * 3;
    const size = Math.min(height * 0.23, spacing * 2.3) * (0.72 + Math.cos(i * 2.4) * 0.24);
    drawPine(context, x, height * 0.87 + size * 0.12, size, "#436e78");
  }
  drawHill(context, width, height * 0.87, height * 0.022, "#eaf3f3", 140, height);
  drawChalet(context, width * (0.79 - progress * 0.055), height * 0.91, Math.min(width / 750, height / 350, 1.1));
}

function drawFinishLine(
  context: CanvasRenderingContext2D,
  x: number,
  top: number,
  bottom: number,
): void {
  const square = Math.max(6, Math.min(12, (bottom - top) / 28));
  const cols = 2;
  const rows = Math.ceil((bottom - top) / square);
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      context.fillStyle = (row + col) % 2 === 0 ? "#f4fafb" : "#344f5c";
      context.fillRect(x + col * square, top + row * square, square, Math.min(square, bottom - top - row * square));
    }
  }
}

const bodyPaths = new Map<ReturnType<typeof racerBody>, Path2D[]>();

export function drawCar(
  context: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  width: number,
  color: string,
  number: number,
  timeMs = 0,
  moving = false,
  wheelAngle = 0,
): void {
  const scale = width / 120;
  const yBob = moving ? Math.sin(timeMs * 0.02 + Number(number)) * 0.65 * scale : 0;

  context.save();
  context.translate(centerX, centerY + yBob);
  context.scale(scale, scale);

  context.fillStyle = "rgba(21, 42, 48, 0.18)";
  context.beginPath();
  context.ellipse(0, 24, 55, 6, 0, 0, Math.PI * 2);
  context.fill();

  const layers = racerBody(number);
  let paths = bodyPaths.get(layers);
  if (!paths) {
    paths = layers.map(([, path]) => new Path2D(path));
    bodyPaths.set(layers, paths);
  }
  layers.forEach(([fill], index) => {
    context.fillStyle = fill === "paint" ? color : fill;
    context.fill(paths[index]);
  });
  wheelCenters.forEach((wheelX) => {
    context.fillStyle = "#263c48";
    context.beginPath();
    context.arc(wheelX, 13, 14, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#ece3cf";
    context.beginPath();
    context.arc(wheelX, 13, 8, 0, Math.PI * 2);
    context.fill();
    const angle = wheelAngle;
    context.strokeStyle = "#576773";
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(wheelX - 6 * Math.cos(angle), 13 - 6 * Math.sin(angle));
    context.lineTo(wheelX + 6 * Math.cos(angle), 13 + 6 * Math.sin(angle));
    context.stroke();
    context.fillStyle = "#69747a";
    context.beginPath();
    context.arc(wheelX, 13, 3, 0, Math.PI * 2);
    context.fill();
  });
  context.fillStyle = "#263e46";
  context.font = "bold 15px Georgia, serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(String(number), 9, 0.5);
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
  width: number,
  color: string,
  fontSize: number,
): void {
  const label = `${username}  ·  ${formatNumber(total)}`;
  context.font = `650 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;
  const pillWidth = Math.min(width - 12, context.measureText(label).width + fontSize * 2.55);
  const pillX = Math.max(6, Math.min(width - pillWidth - 6, x - pillWidth / 2));
  const pillY = y - fontSize * 0.88;
  context.fillStyle = "rgba(249, 253, 253, 0.95)";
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
    pillWidth - fontSize * 2.35,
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
    artScale = 1,
    runout = 0,
  } = options;
  context.clearRect(0, 0, width, height);
  const trackTop = height * 0.25;
  const trackBottom = height * 0.92;
  drawAlpineValley(context, width, trackTop, frame.raceProgress);
  drawSnow(context, width, trackTop, timeMs, compact ? 15 : 34);
  context.fillStyle = "#e8f1f3";
  context.fillRect(0, trackTop, width, height - trackTop);
  const laneCount = Math.max(1, frame.players.length);
  const laneHeight = (trackBottom - trackTop) / laneCount;
  const finishX = width - Math.max(24, width * 0.04);
  const fontSize = Math.min(14 * artScale, laneHeight * 0.21);
  const labelHeight = showLabels ? fontSize * 1.75 + 3 : 0;
  const carWidth = Math.min(width * (artScale > 1 ? 0.24 : 0.14), (laneHeight * 0.94 - labelHeight) / 0.73, (compact ? 85 : 130) * artScale);
  const axleY = (laneHeight + labelHeight + carWidth * 0.24) / 2;
  const startX = carWidth * 0.5 + Math.max(12, width * 0.018);
  const nose = carWidth * 56 / 120;
  const travel = finishX - nose - startX;
  const coast = (width - finishX - 5) * (1 - (1 - runout) ** 2);

  for (let index = 0; index < laneCount; index += 1) {
    const y = trackTop + laneHeight * index;
    if (index % 2 === 0) {
      context.fillStyle = "#d9e8ed";
      context.fillRect(0, y, width, laneHeight);
    }
    context.save();
    context.strokeStyle = "#f7fbfb";
    context.lineWidth = Math.max(1.2, height * 0.002);
    context.setLineDash([Math.max(10, width * 0.016), Math.max(9, width * 0.013)]);
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width - 18, y);
    context.stroke();
    context.restore();
    const boxY = y + axleY;
    context.strokeStyle = "#9cb6c1";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(startX + nose - 9, boxY - carWidth * 0.17);
    context.lineTo(startX + nose, boxY - carWidth * 0.17);
    context.lineTo(startX + nose, boxY + carWidth * 0.20);
    context.lineTo(startX + nose - 9, boxY + carWidth * 0.20);
    context.stroke();
  }
  drawFinishLine(context, finishX, trackTop, trackBottom);
  const flagHeight = Math.min(trackTop * 0.26, 42);
  context.fillStyle = "#456373";
  context.fillRect(finishX - 1, trackTop - flagHeight, 2.5, flagHeight);
  context.fillStyle = "#ce6657";
  polygon(context, [[finishX, trackTop - flagHeight], [finishX - flagHeight * 0.85, trackTop - flagHeight * 0.8], [finishX, trackTop - flagHeight * 0.62]]);
  context.fill();
  frame.players.forEach((entry) => {
    const laneY = trackTop + laneHeight * entry.lane + axleY;
    const distance = (travel + coast) * entry.progress;
    const centerX = startX + distance;
    const moving = entry.progress > 0 && (frame.raceProgress < 1 || (runout > 0 && runout < 1)) && timeMs !== 0;
    if (moving) drawMotion(context, centerX, laneY, carWidth, Math.min(1.35, entry.speed * 0.8), timeMs);
    drawCar(context, centerX, laneY, carWidth, entry.player.color, entry.lane + 1, timeMs, moving,
      timeMs !== 0 ? distance / (carWidth * 14 / 120) : 0);
    if (showLabels) {
      drawLabel(context, centerX, laneY - carWidth * 0.49 - fontSize * 0.87 - 2,
        entry.player.login, entry.rank, entry.total, width, entry.player.color, fontSize);
    }
  });

  const fenceY = trackBottom;
  context.strokeStyle = "#526e75";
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
    context.fillStyle = "#3e5a62";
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
  bottom: number,
): void {
  context.beginPath();
  context.moveTo(0, y);
  for (let x = 0; x < width + 20; x += 20) {
    const wave =
      Math.sin((x + offset) * 0.007) * amplitude +
      Math.sin((x + offset) * 0.013) * amplitude * 0.45;
    context.lineTo(x, y + wave);
  }
  context.lineTo(width, bottom);
  context.lineTo(0, bottom);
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
  const horizon = height * 0.82;
  drawAlpineValley(context, width, horizon, 0);
  context.fillStyle = "#eaf3f3";
  context.fillRect(0, horizon, width, height - horizon);
  context.save();
  context.scale(width, height);
  context.fillStyle = "#bbd2dc";
  context.beginPath();
  context.moveTo(0.72, 0.75);
  context.bezierCurveTo(0.30, 0.81, 0.88, 0.85, 0.08, 1);
  context.lineTo(0.52, 1);
  context.bezierCurveTo(0.95, 0.84, 0.42, 0.82, 0.73, 0.75);
  context.fill();
  context.restore();
  drawChalet(context, width * 0.33, height * 0.84, Math.min(width / 880, height / 680, 1.4));
  for (const [x, y, size] of [[0.08, 0.88, 0.14], [0.14, 0.85, 0.09], [0.96, 0.94, 0.22], [0.015, 0.95, 0.24]]) {
    drawPine(context, width * x, height * y, Math.min(height, width) * size, "#335961");
  }
  drawSnow(context, width, height, timeMs, width < 600 ? 22 : 52);
}

export function drawPodiumCar(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  color: string,
  bib: number,
): void {
  context.clearRect(0, 0, width, height);
  const carWidth = Math.min(width * 0.93, height * 1.26);
  drawCar(context, width / 2, height - carWidth * 0.25 - 2, carWidth, color, bib);
}

export function drawVideoEndCard(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  winnerLogin: string,
  winnerTotal: number,
  siteUrl: string,
): void {
  drawLobbyScene(context, width, height, 0);
  context.fillStyle = "rgba(242,249,250,0.82)";
  roundedRect(context, width * 0.06, height * 0.24, width * 0.88, height * 0.56, width * 0.035);
  context.fill();
  context.fillStyle = "#203f50";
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
