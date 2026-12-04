import { useEffect, useRef } from "react";
import { drawPodiumSkier } from "../canvas/alpine";

interface SkierArtProps {
  color: string;
  bib: number;
  className?: string;
}

export function SkierArt({ color, bib, className }: SkierArtProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const render = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      drawPodiumSkier(context, width, height, color, bib);
    };
    const observer = new ResizeObserver(render);
    observer.observe(canvas);
    render();
    return () => observer.disconnect();
  }, [color, bib]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
