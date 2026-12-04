import { useEffect, useRef } from "react";
import { drawPodiumCar } from "../canvas/alpine";

interface CarArtProps {
  color: string;
  place: number;
  className?: string;
}

export function CarArt({ color, place, className }: CarArtProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(110, Math.floor(canvas.clientWidth || 180));
    const height = Math.max(88, Math.floor(canvas.clientHeight || 110));
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawPodiumCar(context, width, height, color, place);
  }, [color, place]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
