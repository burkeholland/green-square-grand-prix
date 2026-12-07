// Paper train in side view for the share card. Wheels sit on the rail at y 0; the engine faces right.
export type Piece = readonly [fill: string, path: string];

const navy = "#2c3a5e", red = "#e0533f", gold = "#f2c14e", white = "#fdfbf6", kraft = "#c9955c";

const rr = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
const oval = (x: number, y: number, rx: number, ry: number) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;

const gift = (x: number, w: number, h: number, base: number, box: string, rib: string): Piece[] => [
  [box, rr(x, base - h, w, h, 1)],
  [rib, `M${x + w * 0.42} ${base - h}h${w * 0.16}v${h}h${-w * 0.16}Z M${x} ${base - h * 0.62}h${w}v${h * 0.14}h${-w}Z`],
  [rib, `${oval(x + w / 2 - 3, base - h - 2, 3.4, 2.2)} ${oval(x + w / 2 + 3, base - h - 2, 3.4, 2.2)}`],
];

const wheel = (x: number, r: number): Piece[] => [
  [red, circle(x, -r, r)],
  ["#b8402f", circle(x, -r, r * 0.72)],
  [gold, circle(x, -r, r * 0.26)],
];

export const trainBody: readonly Piece[] = [
  [navy, rr(-102, -17, 54, 9, 1.5)],
  [kraft, rr(-104, -21, 58, 5, 1)],
  ...gift(-100, 20, 16, -21, red, gold),
  ...gift(-77, 24, 24, -21, "#3f7fc9", white),
  ...gift(-96, 12, 10, -37, "#3f9a5c", white),
  [navy, rr(-46, -18, 104, 10, 2)],
  [red, "M54 -18H60L75 -2H54Z"],
  ["paint", rr(-2, -46, 58, 30, 10)],
  ["rgba(0,0,30,.2)", "M-2 -25H56V-26Q56 -16 46 -16H8Q-2 -16 -2 -26Z"],
  [gold, "M14 -46h3v30h-3Z M33 -46h3v30h-3Z"],
  [navy, oval(56, -31, 5, 15)],
  ["#2f8a4c", circle(45, -31, 7.5)],
  ["paint", circle(45, -31, 4.5)],
  [red, "M45 -24L40 -21V-27Z M45 -24L50 -21V-27Z"],
  [gold, "M14 -45Q14 -54 21 -54Q28 -54 28 -45Z"],
  [navy, "M37 -45H47L51 -64H33Z"],
  [navy, rr(31, -70, 22, 6, 2)],
  [white, "M31 -70H53L52 -73.5H32Z"],
  [navy, rr(48, -54, 9, 8, 2)],
  ["#ffd977", circle(57, -50, 3)],
  ["paint", rr(-44, -70, 46, 56, 3)],
  ["rgba(0,0,30,.2)", "M-44 -24H2V-17Q2 -14 -1 -14H-41Q-44 -14 -44 -17Z"],
  [gold, "M-44 -27h46v2.5h-46Z"],
  [navy, rr(-36, -65, 30, 27, 5)],
  ["#ffd36b", rr(-34, -63, 26, 23, 4)],
  [navy, rr(-50, -78, 58, 9, 3)],
  [white, "M-51 -78H9L7 -82H-49Z"],
  ...[-92, -58, 48].flatMap((x) => wheel(x, 6)),
  ...[-27, -2, 23].flatMap((x) => wheel(x, 11)),
  [gold, "M-27 -15.5L23 -15.5L23 -12.5L-27 -12.5Z"],
];

const KINDS = ["fox", "hare", "bear", "badger"] as const;
const FUR = { fox: "#e9772f", hare: "#d4bfa0", bear: "#8b5a3a", badger: "#ece8e0" };

// The engineer peeks out of the cab window, wearing a Santa hat.
export const trainEngineer = (bib: number): readonly Piece[] => {
  const kind = KINDS[(bib - 1) % KINDS.length], fur = FUR[kind], hx = -20, hy = -46;
  const ears: Piece[] =
    kind === "hare" ? [[fur, `${oval(hx - 4, hy - 11, 2.6, 7)} ${oval(hx + 4, hy - 11, 2.6, 7)}`]]
    : kind === "fox" ? [[fur, `M${hx - 9} ${hy - 5}L${hx - 7} ${hy - 13}L${hx - 3} ${hy - 5}Z M${hx + 3} ${hy - 5}L${hx + 7} ${hy - 13}L${hx + 9} ${hy - 5}Z`]]
    : [[kind === "badger" ? "#8d8f98" : fur, `${circle(hx - 7, hy - 6, 3.2)} ${circle(hx + 7, hy - 6, 3.2)}`]];
  return [
    ...ears,
    [fur, oval(hx, hy, 8.5, 8)],
    ...(kind === "badger" ? [["#2a2b33", `${oval(hx - 4, hy - 1, 2.2, 6)} ${oval(hx + 4, hy - 1, 2.2, 6)}`] as Piece] : []),
    [kind === "fox" ? "#fbf4e8" : kind === "bear" ? "#d9b28a" : "#f6f0e6", oval(hx + 5, hy + 3, 5, 3.4)],
    [kind === "hare" ? "#e88a95" : "#23202a", circle(hx + 9, hy + 2, 1.5)],
    ["#1b1c26", `${circle(hx + 1, hy - 1, 1.3)} ${circle(hx + 6, hy - 1, 1.3)}`],
    [red, `M${hx - 9} ${hy - 5}L${hx + 8} ${hy - 6}L${hx - 7} ${hy - 18}Z`],
    [white, rr(hx - 10, hy - 7.5, 19, 4, 2)],
    [white, circle(hx - 8, hy - 17, 2.4)],
    [navy, "M-22 -63h2v23h-2Z"],
  ];
};
