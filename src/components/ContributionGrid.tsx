import { useMemo } from "react";
import { SQUARE_GREENS, contributionLevel } from "../lib/raceMath";
import type { ContributionDay } from "../types";

const PITCH = 12;
const CELL = 10;

// A cut-paper copy of a GitHub contribution graph: weeks run left to right, Sunday on top.
export function ContributionGrid({ days }: { days: ContributionDay[] }) {
  const cells = useMemo(() => {
    const max = days.reduce((top, day) => Math.max(top, day.count), 0);
    const offset = days.length ? new Date(`${days[0].date}T00:00:00Z`).getUTCDay() : 0;
    return days.map((day, index) => {
      const slot = index + offset;
      const tilt = Math.sin(index * 12.9898) * 43758.5453;
      return {
        key: day.date,
        x: Math.floor(slot / 7) * PITCH,
        y: (slot % 7) * PITCH,
        level: contributionLevel(day.count, max),
        turn: ((tilt - Math.floor(tilt)) - 0.5) * 7,
      };
    });
  }, [days]);
  const weeks = cells.length ? cells[cells.length - 1].x / PITCH + 1 : 1;

  return (
    <svg
      className="contribution-grid"
      viewBox={`0 0 ${weeks * PITCH} ${7 * PITCH}`}
      preserveAspectRatio="xMinYMid meet"
      aria-hidden="true"
    >
      {cells.map((cell) => (
        <rect
          key={cell.key}
          x={cell.x + 1}
          y={cell.y + 1}
          width={CELL}
          height={CELL}
          rx={1.5}
          fill={SQUARE_GREENS[cell.level]}
          transform={`rotate(${cell.turn.toFixed(1)} ${cell.x + 6} ${cell.y + 6})`}
        />
      ))}
    </svg>
  );
}
