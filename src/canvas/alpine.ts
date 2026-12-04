import type { RaceFrame } from "../types";
import { formatNumber } from "../lib/raceMath";
import { skiGear, skierTop, type Piece } from "../lib/skierArt";
import { paperRanges } from "../lib/alpineArt";

interface RaceSceneOptions {
  width: number;
  height: number;
  frame: RaceFrame;
  compact?: boolean;
  showLabels?: boolean;
  artScale?: number;
  runout?: number;
  reducedMotion?: boolean;
  gateSeconds?: number;
  sceneryScreens?: number;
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

let ridgePaths: Path2D[][] | undefined;
let cloud: Path2D | undefined;

function ambientTravel(width: number, seconds: number) {
  return seconds * Math.max(70, width * 0.095);
}

function drawRidges(ctx: CanvasRenderingContext2D, width: number, height: number, travel: number) {
  const paths = ridgePaths ??= paperRanges.map(range => range.faces.map(([, d]) => new Path2D(d)));
  const panorama = Math.max(width, height * 1.75);
  // The cut edge and the shadow belong to each sheet, not the whole landscape.
  // Keep the light on the upper left even on the mirrored repeat.
  paperRanges.forEach(({ speed, offsetY, lift, faces }, layer) => {
    const scroll = (panorama - width) / 2 + travel * speed;
    for (let tile = Math.floor(scroll / panorama); tile < Math.ceil((scroll + width) / panorama); tile++) {
      ctx.save();
      const flip = tile % 2 !== 0;
      ctx.translate(tile * panorama - scroll + (flip ? panorama : 0), 0);
      ctx.scale((flip ? -1 : 1) * panorama / 1200, height / 190);
      ctx.beginPath();
      ctx.rect(0, 0, 1200.5, 210);
      ctx.clip();
      ctx.translate(0, offsetY);
      const direction = flip ? -1 : 1;
      ctx.save();
      ctx.translate(direction * 15 * lift, 3.5 * lift);
      ctx.fillStyle = "rgba(38,60,74,0.27)";
      ctx.fill(paths[layer][0]);
      ctx.restore();
      ctx.save();
      ctx.translate(direction * 4 * lift, -0.75 * lift);
      ctx.fillStyle = "#d9c7a6";
      ctx.fill(paths[layer][0]);
      ctx.restore();
      faces.forEach(([color], i) => {
        ctx.fillStyle = color;
        ctx.fill(paths[layer][i]);
      });
      ctx.restore();
    }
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

function stageX(x: number, travel: number, width: number, margin: number) {
  const period = width + margin * 2;
  return ((x - travel + margin) % period + period) % period - margin;
}

function drawPaperSky(ctx: CanvasRenderingContext2D, width: number, height: number, travel: number) {
  const radius = Math.min(width * 0.078, height * 0.105);
  const sunX = stageX(width * 0.68, travel * 0.19, width, radius + 12);
  ctx.save();
  ctx.translate(sunX, height * 0.16);
  for (const [offset, color] of [[0.10, "#9bb6b8"], [0.035, "#d5b687"], [0, "#ffe8ac"]] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(radius * offset, radius * offset, radius, radius * 0.98, 0, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.restore();
  for (const [x, y, s] of [[0.17, 0.13, 0.95], [0.78, 0.24, 0.7]]) {
    const scale = Math.min(width / 850, height / 380) * s;
    ctx.save();
    ctx.translate(stageX(width * x, travel * 0.8, width, 59 * scale), height * y);
    ctx.scale(scale, scale);
    cloud ??= new Path2D("M-54 4 Q-52 -4 -37 -4 Q-32 -19 -14 -12 Q0 -30 21 -11 Q38 -13 41 -4 Q56 -3 54 3 L27 6Z");
    ctx.fillStyle = "#abc5cc";
    ctx.fill(cloud);
    ctx.translate(-2, -3);
    ctx.fillStyle = "#f4f4e8";
    ctx.fill(cloud);
    ctx.restore();
  }
}

function drawGondola(context: CanvasRenderingContext2D, width: number, height: number, travel: number) {
  const left = -width * 0.08;
  const span = width * 1.16;
  context.strokeStyle = "#597887";
  context.lineWidth = Math.max(1, Math.min(2.4, height * 0.005));
  context.beginPath();
  context.moveTo(left, -height * 0.15);
  context.lineTo(left + span, height * 0.36);
  context.stroke();
  const x = stageX(width * 0.70, travel * 0.22, width, 42);
  const t = (x - left) / span;
  context.save();
  context.translate(x, height * (-0.15 + 0.51 * t));
  const scale = Math.min(width / 780, height / 390, 1.5);
  context.scale(scale, scale);
  context.fillStyle = "#44606b";
  context.fillRect(-1.5, 0, 3, 10);
  context.fillStyle = "#855a51";
  roundedRect(context, -12, 12, 28, 19, 6);
  context.fill();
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
  travel: number,
): void {
  const sky = context.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#83b4ce");
  sky.addColorStop(0.7, "#dcebef");
  sky.addColorStop(1, "#f5fbfb");
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);
  drawPaperSky(context, width, height, travel);
  drawRidges(context, width, height, travel);
  drawGondola(context, width, height, travel);
  drawHill(context, width, height * 0.78, height * 0.034, "#c2dae1", 51 + travel * 0.36, height);
  const spacing = Math.max(18, Math.min(44, width * 0.038));
  const treeScroll = travel * 0.36;
  for (let i = Math.floor(treeScroll / spacing) - 1; i < Math.ceil((width + treeScroll) / spacing) + 1; i++) {
    const x = (i + 0.37 * Math.sin(i * 2.13)) * spacing - treeScroll;
    const size = Math.min(height * 0.23, spacing * 2.3) * (0.72 + Math.cos(i * 2.4) * 0.24);
    drawPine(context, x, height * 0.87 + size * 0.12, size, "#436e78");
  }
  drawHill(context, width, height * 0.87, height * 0.022, "#eaf3f3", 140 + travel * 0.36, height);
  const chaletX = stageX(width * 0.79, treeScroll, width, 150);
  drawChalet(context, chaletX, height * 0.91, Math.min(width / 750, height / 350, 1.1));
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

const paperPaths = new Map<readonly Piece[], Path2D[]>();

function drawPieces(ctx: CanvasRenderingContext2D, pieces: readonly Piece[], color: string) {
  let paths = paperPaths.get(pieces);
  if (!paths) {
    paths = pieces.map(([, d]) => new Path2D(d));
    paperPaths.set(pieces, paths);
  }
  pieces.forEach(([fill], i) => {
    ctx.fillStyle = fill === "paint" ? color : fill;
    ctx.fill(paths[i]);
  });
}

export function drawSkier(
  context: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  width: number,
  color: string,
  bib: number,
  pitch = 0,
  lean = 0,
): void {
  const scale = width / 120;
  context.save();
  context.translate(centerX, centerY);
  context.rotate(pitch);
  context.scale(scale, scale);
  context.fillStyle = "rgba(56, 93, 113, 0.19)";
  context.beginPath();
  context.ellipse(-3, 5, 53, 4, 0, 0, Math.PI * 2);
  context.fill();
  drawPieces(context, skiGear, color);
  context.translate(-13, -35);
  context.rotate(lean * 0.13);
  context.translate(13, 35);
  drawPieces(context, skierTop(bib), color);
  context.fillStyle = "#263e46";
  context.font = "bold 10px system-ui, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(String(bib), -5, -42);
  context.restore();
}

function powderWake(ctx: CanvasRenderingContext2D, size: number, phase: number, speed: number) {
  ctx.save();
  const opacity = ctx.globalAlpha;
  ctx.scale(size / 120, size / 120);
  const length = 65 + Math.min(speed, 2) * 25;
  ctx.fillStyle = "rgba(255,255,255,0.84)";
  ctx.beginPath();
  ctx.moveTo(-13, 2);
  ctx.quadraticCurveTo(-55, -3, -length, -16);
  ctx.quadraticCurveTo(-length + 18, -5, -length - 12, -9);
  ctx.quadraticCurveTo(-62, 6, -13, 2);
  ctx.fill();
  for (let i = 0; i < 7; i++) {
    const p = (phase * 2 + i * 0.31) % 1;
    const x = -24 - p * length;
    const y = -4 - Math.sin(Math.PI * p) * (8 + (i % 3) * 4);
    ctx.globalAlpha = opacity * (1 - p);
    polygon(ctx, [[x, y], [x - 3 - i % 4, y - 2], [x - 4, y + 2]]);
    ctx.fill();
  }
  ctx.restore();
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

export function cameraScreens(progress: number, runout: number) {
  return progress * 4.8 + (1 - (1 - runout) ** 2) * 0.31;
}

export function drawRaceScene(
  context: CanvasRenderingContext2D,
  options: RaceSceneOptions,
): void {
  const {
    width,
    height,
    frame,
    compact = false,
    showLabels = true,
    artScale = 1,
    runout = 0,
    reducedMotion = false,
  } = options;
  context.clearRect(0, 0, width, height);
  const top = height * 0.21;
  const drop = Math.min(height * 0.20, width * 0.33);
  const grade = drop / width;
  const foot = height * 0.94 - drop;
  const band = (foot - top) / Math.max(1, frame.players.length);
  const sideLabels = band < 76 * artScale;
  const font = Math.min(14 * artScale, band * (sideLabels ? 0.30 : 0.24));
  const labelSpace = showLabels && !sideLabels ? font * 1.9 + 2 : 0;
  const size = Math.min((band * 0.92 - labelSpace) / 0.97, width * (artScale > 1 ? 0.24 : 0.17), (compact ? 80 : 132) * artScale);
  const startX = size * 0.51 + width * 0.025;
  const line = width * 0.94;
  const pitch = Math.atan(grade);
  const tip = size / 120 * (62 * Math.cos(pitch) + 8 * Math.sin(pitch));
  const course = line - tip - startX;
  const p = frame.raceProgress;
  // The camera follows the pack. The finish stays planted in the snow while the
  // camera continues into the runout far enough for the last skier to cross.
  const settle = 1 - (1 - runout) ** 2;
  const screens = cameraScreens(p, runout);
  const camera = width * screens;
  const sceneTravel = width * (options.sceneryScreens ?? (reducedMotion ? 0 : screens));
  const gateTravel = ambientTravel(width, options.gateSeconds ?? 0);
  drawAlpineValley(context, width, top + drop + 2, sceneTravel * 2.4 + gateTravel);
  context.save();
  context.transform(1, grade, 0, 1, 0, 0);
  const snow = context.createLinearGradient(0, top, 0, foot);
  snow.addColorStop(0, "#f5faf9");
  snow.addColorStop(1, "#c8e0e8");
  const lip = Math.min(7 * artScale, height * 0.01);
  context.fillStyle = "#7a9ba8";
  context.fillRect(0, top - lip, width, lip + 1);
  context.fillStyle = "#e3d3b9";
  context.fillRect(0, top - lip * 0.5, width, lip);
  context.fillStyle = snow;
  context.fillRect(0, top, width, height);
  // Short wind lips and small paired course pennants, not painted racing lanes.
  const spacing = Math.max(size * 2.1, width * 0.21);
  const first = Math.floor(sceneTravel / spacing);
  for (let i = first - 1; i <= first + Math.ceil(width / spacing) + 1; i++) {
    const x = i * spacing - sceneTravel;
    for (let j = 0; j < 3; j++) {
      const y = top + (0.12 + j * 0.32 + Math.sin(i * 1.85 + j) * 0.075) * (foot - top);
      const shift = spacing * (0.28 + j * 0.17);
      context.fillStyle = "#bcd6e040";
      context.beginPath();
      context.moveTo(x + shift, y);
      context.quadraticCurveTo(x + shift + spacing * 0.17, y - 5 * artScale, x + shift + spacing * 0.3, y - artScale);
      context.quadraticCurveTo(x + shift + spacing * 0.16, y - artScale, x + shift, y + 2 * artScale);
      context.fill();
    }
    if (i % 2 === 0) {
      const h = Math.min(top * 0.18, 30 * artScale);
      context.fillStyle = "#5b7885";
      context.fillRect(x, top - h, 2 * artScale, h);
      context.fillStyle = i % 4 === 0 ? "#cb6859" : "#488499";
      polygon(context, [[x, top - h], [x + h * 0.7, top - h * 0.88], [x, top - h * 0.55]]);
      context.fill();
    }
  }
  const finishX = line + width * 4.8 - camera;
  if (finishX < width) {
    drawFinishLine(context, finishX, top, foot);
    const h = Math.min(top * 0.26, 42 * artScale);
    context.fillStyle = "#456373";
    context.fillRect(finishX, top - h, 2.5 * artScale, h);
    context.fillStyle = "#ba5148";
    polygon(context, [[finishX, top - h], [finishX - h, top - h * 0.9], [finishX, top - h * 0.48]]);
    context.fill();
  }
  context.restore();
  frame.players.forEach((entry) => {
    const x = startX + course * entry.progress + width * 0.035 * settle;
    const base = top + band * (entry.lane + 0.5) + (labelSpace + size * 0.84) / 2;
    const wavelength = Math.max(width * 0.19, size * 2.8);
    const phaseAt = (at: number) => (at + sceneTravel) * Math.PI * 2 / wavelength + entry.lane * 1.9;
    const amp = reducedMotion ? 0 : Math.min(size * 0.09, band * 0.045);
    const elevation = (at: number) => base + at * grade + Math.sin(phaseAt(at)) * amp;
    const y = elevation(x);
    const length = Math.min(camera + x - startX, size * 2.45);
    if (length > 1 && !reducedMotion) {
      context.save();
      context.strokeStyle = "#99b8c5";
      context.lineWidth = Math.max(1, size * 0.02);
      context.lineCap = "round";
      for (const edge of [-0.045, 0.012]) {
        context.beginPath();
        for (let i = 0; i <= 18; i++) {
          const at = x - length * (1 - i / 18);
          const gy = elevation(at) + edge * size;
          if (!i) context.moveTo(at, gy); else context.lineTo(at, gy);
        }
        context.stroke();
      }
      context.translate(x, y);
      context.rotate(pitch);
      context.globalAlpha = Math.min(1, p * 60) * (1 - runout);
      powderWake(context, size, (p * 30 + settle * 2 + entry.lane * 0.27), entry.speed);
      context.restore();
    }
    drawSkier(context, x, y, size, entry.player.color, entry.lane + 1, pitch,
      reducedMotion ? 0 : Math.cos(phaseAt(x)) * Math.min(1, p * 45) * (1 - runout));
    if (showLabels && sideLabels) {
      // Move the tag beside the skier in crowded fields. Stacking the two would
      // shrink ten skiers on a phone to the size of their rank badges.
      const onRight = x < width / 2;
      const left = onRight ? x + size * 0.5 : 0;
      const room = onRight ? width - left : x - size * 0.5;
      context.save();
      context.translate(left, 0);
      drawLabel(context, onRight ? 0 : room, y - size * 0.35,
        entry.player.login, entry.rank, entry.total, room, entry.player.color, font);
      context.restore();
    } else if (showLabels) {
      drawLabel(context, x, y - size * 0.9 - font * 0.88 - 1,
        entry.player.login, entry.rank, entry.total, width, entry.player.color, font);
    }
  });
  // Nearest paper strip moves slowest; its high edge stays below the last skier.
  context.save();
  context.transform(1, grade, 0, 1, 0, 0);
  const near = sceneTravel * 0.26;
  drawHill(context, width, foot + height * 0.025, height * 0.012, "#accbd5", near, height);
  const interval = Math.max(100 * artScale, width * 0.23);
  for (let i = Math.floor(near / interval) - 1; i < (near + width) / interval + 1; i++) {
    const x = i * interval - near + 0.13 * interval;
    drawPine(context, x, foot + height * 0.15, height * (0.105 + 0.018 * Math.sin(i * 1.83)), "#527985");
  }
  context.restore();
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
  const travel = ambientTravel(width, timeMs / 1000);
  const near = travel * 0.12;
  drawAlpineValley(context, width, horizon, travel);
  context.fillStyle = "#eaf3f3";
  context.fillRect(0, horizon, width, height - horizon);
  drawHill(context, width, height * 0.83, height * 0.023, "#d4e4e6", near + 76, height);
  drawHill(context, width, height * 0.91, height * 0.034, "#a9c5ce", near + 140, height);
  drawHill(context, width, height * 0.919, height * 0.034, "#f5f7ea", near + 147, height);
  drawChalet(context, stageX(width * 0.33, near, width, 104), height * 0.84, Math.min(width / 880, height / 680, 1.4));
  for (const [x, y, size] of [[0.08, 0.88, 0.14], [0.14, 0.85, 0.09], [0.96, 0.94, 0.22], [0.015, 0.95, 0.24]]) {
    const h = Math.min(height, width) * size;
    drawPine(context, stageX(width * x, near, width, h * 0.34), height * y, h, "#335961");
  }
  drawSnow(context, width, height, timeMs, width < 600 ? 22 : 52);
}

export function drawPodiumSkier(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  color: string,
  bib: number,
): void {
  context.clearRect(0, 0, width, height);
  const size = Math.min(width * 0.92, height);
  drawSkier(context, width / 2, height - size * 0.07 - 1, size, color, bib);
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
  drawLobbyScene(context, width, height, timeMs);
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
