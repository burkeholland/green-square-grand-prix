// One side elevation for the live canvas, podium, and share art. The nose is at x=56.
type Layer = readonly [fill: string, path: string];
const chassis: readonly Layer[] = [
  // Tail fin, chassis and the driver's streaming scarf.
  ["paint", "M-50 -5 Q-54 -12 -51 -22 Q-50 -25 -47 -22 L-32 -11 -21 -7Z"],
  ["#273e4a", "M-46 6 Q-25 0 42 5 L50 12 Q47 18 39 18 H-37 Q-47 17 -46 6Z"],
  ["#ca5148", "M-12 -20 Q-26 -34 -42 -26 L-37 -24 -42 -20 Q-28 -27 -14 -16Z"],
] as const;

const drivers: readonly (readonly Layer[])[] = [
  // Fox, hare, bear, and badger. Each silhouette reads even at track scale.
  [["#b96b3d", "M-22 -13 L-24 -35 -16 -29 Q-9 -32 -3 -28 L0 -33 2 -21 10 -16 5 -10 -10 -7Z"],
   ["#fff0ce", "M-17 -19 Q-11 -15 -6 -17 L2 -19 9 -15 5 -10 Q-6 -5 -17 -14Z"]],
  [["#c9b9a6", "M-21 -12 Q-24 -18 -19 -26 Q-32 -43 -27 -50 Q-20 -52 -12 -30 Q-19 -55 -13 -57 Q-6 -60 -5 -31 Q2 -28 2 -19 L8 -16 Q11 -8 -9 -7Z"],
   ["#e69b91", "M-14 -35 Q-21 -48 -25 -47 Q-23 -40 -17 -33Z M-9 -35 Q-14 -51 -12 -53 Q-8 -49 -8 -37Z"]],
  [
  ["#996945", "M-22 -13 Q-27 -17 -24 -23 Q-28 -27 -24 -30 Q-21 -32 -18 -29 Q-10 -34 -3 -28 Q2 -30 4 -26 Q5 -23 2 -21 L3 -16 Q11 -15 7 -10 Q2 -5 -8 -7Z"],
  ["#d9aa77", "M-17 -23 Q-10 -28 -3 -24 L2 -18 Q8 -17 7 -13 Q3 -8 -7 -10 Q-15 -11 -17 -17Z"],
  ],
  [["#657582", "M-23 -13 Q-26 -21 -21 -27 Q-26 -35 -19 -35 L-13 -30 Q-3 -33 2 -23 L3 -18 11 -14 5 -9 -12 -7Z"],
   ["#f3eddd", "M-19 -27 Q-9 -35 -3 -26 L3 -19 10 -15 6 -12 Q0 -11 -9 -21Z"]],
];
const cockpit: readonly Layer[] = [
  ["#244553", "M-23 -22 Q-15 -32 -5 -28 Q0 -27 2 -23 L-5 -23 -16 -19Z"],
  ["#f8eaca", "M-23 -20 L-13 -21 Q-11 -25 -6 -25 L1 -25 Q4 -25 4 -22 L3 -18 Q2 -16 -2 -16 H-6 Q-11 -16 -12 -19 L-22 -17Z"],
  ["#437486", "M-8 -22 Q-7 -23 -5 -23 H1 L0 -19 H-5 Q-8 -19 -8 -22Z"],
  ["#263e46", "M3 -16 Q8 -18 9 -15 Q9 -13 6 -12Z"],
  ["#e56f5f", "M-21 -11 Q-11 -12 -4 -9 L-7 -4 -21 -6Z"],
  ["#2b4248", "M3 -4 L10 -15 Q11 -17 13 -15 L7 -3Z"],
  // The barrel-shaped bonnet, cream coachline and brass headlamp.
  ["paint", "M-49 -7 Q-45 -12 -36 -12 L-25 -14 Q-20 -14 -17 -6 Q-7 0 3 -6 L10 -13 Q13 -16 22 -13 L44 -8 Q54 -6 56 1 Q56 9 44 12 L-39 13 Q-51 12 -51 3Z"],
  ["#fff0cf", "M-46 1 Q-26 5 -10 3 L45 -2 48 0 Q28 5 0 7 Q-28 9 -46 5Z"],
  ["#35505a", "M23 -11 L25 -10 23 -6 21 -6Z M28 -10 L30 -9 28 -5 26 -5Z M33 -9 L35 -8 33 -4 31 -4Z"],
  ["#f7ce78", "M49 -7 Q53 -8 55 -5 L56 -1 50 0 Q48 -1 49 -7Z"],
  ["#fff5dc", "M-1 0 A10 10 0 1 0 19 0 A10 10 0 1 0 -1 0Z"],
] as const;

const teams = drivers.map(driver => [...chassis, ...driver, ...cockpit]);
export function racerBody(bib: number) {
  return teams[(bib - 1) % teams.length];
}

export const wheelCenters = [-34, 36] as const;
