import { useEffect, useRef } from "react";
import { cameraScreens, drawRaceScene } from "../canvas/alpine";
import type { RaceFrame } from "../types";
import { useSceneryMotion } from "./SceneryMotion";

interface RaceCanvasProps {
  frame: RaceFrame;
  runout: number;
  onLeaderChange?: (login: string | null) => void;
}

export function RaceCanvas({ frame, runout, onLeaderChange }: RaceCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(frame);
  const runoutRef = useRef(runout);
  const leaderCallbackRef = useRef(onLeaderChange);
  const lastLeaderRef = useRef<string | null>(null);
  const playing = useSceneryMotion();
  const playingRef = useRef(playing);
  playingRef.current = playing;

  frameRef.current = frame;
  runoutRef.current = runout;
  leaderCallbackRef.current = onLeaderChange;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    let animation = 0;
    let previousTime: number | undefined;
    let previousCamera = 0;
    let sceneryScreens = 0;
    let gateSeconds = 0;
    const tick = (now: number) => {
      const bounds = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.floor(bounds.width));
      const height = Math.max(1, Math.floor(bounds.height));
      if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio)) {
        canvas.width = Math.floor(width * ratio);
        canvas.height = Math.floor(height * ratio);
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const frame = frameRef.current;
      const camera = cameraScreens(frame.raceProgress, runoutRef.current);
      if (playingRef.current) {
        sceneryScreens += camera - previousCamera;
        if (frame.raceProgress === 0) gateSeconds += (now - (previousTime ?? now)) / 1000;
      }
      previousTime = now;
      previousCamera = camera;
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
        runout: runoutRef.current,
        reducedMotion: !playingRef.current,
        gateSeconds,
        sceneryScreens,
        compact: width < 620,
      });
      animation = requestAnimationFrame(tick);
    };
    animation = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animation);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="race-canvas"
      role="img"
      aria-label={`Downhill standings: ${frame.players.map(({ player, total, rank }) => `${player.login}, place ${rank}, ${total} contributions`).join("; ")}`}
      data-testid="race-canvas"
    />
  );
}
