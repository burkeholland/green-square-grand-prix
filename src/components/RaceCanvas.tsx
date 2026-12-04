import { useEffect, useMemo, useRef } from "react";
import { drawRaceScene } from "../canvas/alpine";
import { createRaceFrame } from "../lib/raceMath";
import type { RaceData } from "../types";

interface RaceCanvasProps {
  data: RaceData;
  progress: number;
  onLeaderChange?: (login: string | null) => void;
}

export function RaceCanvas({ data, progress, onLeaderChange }: RaceCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progressRef = useRef(progress);
  const leaderCallbackRef = useRef(onLeaderChange);
  const lastLeaderRef = useRef<string | null>(null);

  progressRef.current = progress;
  leaderCallbackRef.current = onLeaderChange;

  const playerNames = useMemo(
    () => data.players.map((player) => player.login).join(", "),
    [data.players],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let animation = 0;
    const tick = (time: number) => {
      const bounds = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.floor(bounds.width));
      const height = Math.max(1, Math.floor(bounds.height));
      if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio)) {
        canvas.width = Math.floor(width * ratio);
        canvas.height = Math.floor(height * ratio);
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const frame = createRaceFrame(data, progressRef.current);
      if (frame.leaderLogin !== lastLeaderRef.current) {
        if (lastLeaderRef.current && frame.leaderLogin) {
          leaderCallbackRef.current?.(frame.leaderLogin);
        }
        lastLeaderRef.current = frame.leaderLogin;
      }
      drawRaceScene(context, {
        width,
        height,
        frame,
        timeMs: reducedMotion ? 0 : time,
        compact: width < 620,
      });
      animation = requestAnimationFrame(tick);
    };
    animation = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animation);
  }, [data]);

  return (
    <canvas
      ref={canvasRef}
      className="race-canvas"
      role="img"
      aria-label={`Contribution race between ${playerNames}`}
      data-testid="race-canvas"
    />
  );
}
