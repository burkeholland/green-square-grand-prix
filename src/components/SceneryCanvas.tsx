import { useEffect, useRef } from "react";
import { drawLobbyScene } from "../canvas/alpine";
import { useSceneryMotion } from "./SceneryMotion";

interface SceneryCanvasProps {
  className?: string;
  at?: "course" | "finish";
}

export function SceneryCanvas({ className, at = "course" }: SceneryCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(0);
  const playing = useSceneryMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const render = (time: number) => {
      const bounds = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.floor(bounds.width));
      const height = Math.max(1, Math.floor(bounds.height));
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const layers = drawLobbyScene(context, width, height, time, at);
      if (layers) canvas.dataset.layers = JSON.stringify(layers);
    };

    let animation = 0;
    let previous: number | undefined;
    const tick = (time: number) => {
      elapsed.current += time - (previous ?? time);
      previous = time;
      render(elapsed.current);
      animation = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(animation);
      previous = undefined;
      render(elapsed.current);
      if (playing && !document.hidden) animation = requestAnimationFrame(tick);
    };
    const resize = new ResizeObserver(() => render(elapsed.current));
    resize.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      cancelAnimationFrame(animation);
      resize.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [playing, at]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
