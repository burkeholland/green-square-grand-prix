let audioContext: AudioContext | null = null;

export async function primeRaceAudio(): Promise<void> {
  if (!("AudioContext" in window)) return;
  audioContext ??= new AudioContext();
  if (audioContext.state === "suspended") await audioContext.resume();
}

export function playRaceTone(kind: "countdown" | "go" | "lead" | "finish"): void {
  if (!audioContext || audioContext.state !== "running") return;
  const frequencies = {
    countdown: 330,
    go: 660,
    lead: 520,
    finish: 784,
  } as const;
  const duration = kind === "finish" ? 0.65 : 0.18;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const now = audioContext.currentTime;
  oscillator.type = kind === "finish" ? "triangle" : "sine";
  oscillator.frequency.setValueAtTime(frequencies[kind], now);
  if (kind === "finish") {
    oscillator.frequency.exponentialRampToValueAtTime(1174, now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(kind === "finish" ? 0.16 : 0.09, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + duration);
}
