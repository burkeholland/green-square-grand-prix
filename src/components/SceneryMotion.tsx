import { createContext, useContext, useEffect, useState, type PropsWithChildren } from "react";
import { Pause, Play } from "lucide-react";

const Motion = createContext<{ playing: boolean; toggle: () => void } | null>(null);

function useMotion() {
  const motion = useContext(Motion);
  if (!motion) throw new Error("Missing scenery motion provider");
  return motion;
}

export function SceneryMotionProvider({ children }: PropsWithChildren) {
  const [playing, setPlaying] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPlaying(!preference.matches);
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);
  return <Motion.Provider value={{ playing, toggle: () => setPlaying(p => !p) }}>{children}</Motion.Provider>;
}

export const useSceneryMotion = () => useMotion().playing;

export function SceneryMotionButton() {
  const { playing, toggle } = useMotion();
  const label = playing ? "Pause scenery" : "Play scenery";
  return (
    <button className="icon-text-button scenery-toggle" type="button" onClick={toggle} aria-label={label} title={label}>
      {playing ? <Pause size={16} /> : <Play size={16} />}
    </button>
  );
}
