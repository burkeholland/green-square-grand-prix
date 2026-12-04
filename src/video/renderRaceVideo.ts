import { ArrayBufferTarget, Muxer } from "mp4-muxer";
import type { RaceData, VideoFormat } from "../types";
import { drawVideoFrame, VIDEO_DURATION_SECONDS } from "./drawVideoFrame";

export interface VideoOutput {
  blob: Blob;
  extension: "mp4" | "webm";
}

const FPS = 30;

function abortIfNeeded(signal: AbortSignal): void {
  if (signal.aborted) throw new DOMException("Video render cancelled.", "AbortError");
}

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

async function selectMp4Codec(
  width: number,
  height: number,
): Promise<VideoEncoderConfig | null> {
  if (!("VideoEncoder" in window) || !("VideoFrame" in window)) return null;
  const codecs = ["avc1.640033", "avc1.640028", "avc1.4d0034", "avc1.42e01f"];
  for (const codec of codecs) {
    const config: VideoEncoderConfig = {
      codec,
      width,
      height,
      bitrate: 6_500_000,
      framerate: FPS,
      latencyMode: "quality",
      avc: { format: "avc" },
    };
    try {
      const support = await VideoEncoder.isConfigSupported(config);
      if (support.supported) return config;
    } catch {
      // Try the next H.264 profile supported by the browser.
    }
  }
  return null;
}

async function waitForEncoder(encoder: VideoEncoder): Promise<void> {
  while (encoder.encodeQueueSize > 6) {
    await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
  }
}

async function renderWebCodecs(
  data: RaceData,
  width: number,
  height: number,
  config: VideoEncoderConfig,
  onProgress: (progress: number) => void,
  signal: AbortSignal,
): Promise<VideoOutput> {
  const canvas = createCanvas(width, height);
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("This browser could not create a video canvas.");
  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: {
      codec: "avc",
      width,
      height,
    },
    firstTimestampBehavior: "offset",
    fastStart: "in-memory",
  });
  let encodingError: Error | null = null;
  const encoder = new VideoEncoder({
    output: (chunk, metadata) => {
      try {
        muxer.addVideoChunk(chunk, metadata);
      } catch (error) {
        encodingError = error instanceof Error ? error : new Error("MP4 muxing failed.");
      }
    },
    error: (error) => {
      encodingError = error instanceof Error ? error : new Error("Video encoding failed.");
    },
  });
  encoder.configure(config);
  const frameCount = VIDEO_DURATION_SECONDS * FPS;

  try {
    for (let index = 0; index < frameCount; index += 1) {
      abortIfNeeded(signal);
      if (encodingError) throw encodingError;
      const elapsed = index / FPS;
      drawVideoFrame(context, width, height, data, elapsed);
      const timestamp = Math.round(elapsed * 1_000_000);
      const frame = new VideoFrame(canvas, {
        timestamp,
        duration: Math.round(1_000_000 / FPS),
      });
      encoder.encode(frame, { keyFrame: index % (FPS * 2) === 0 });
      frame.close();
      if (index % 4 === 0) {
        onProgress(index / frameCount);
        await waitForEncoder(encoder);
        await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
      }
    }
    await encoder.flush();
    if (encodingError) throw encodingError;
    muxer.finalize();
    const target = muxer.target as ArrayBufferTarget;
    onProgress(1);
    return {
      blob: new Blob([target.buffer], { type: "video/mp4" }),
      extension: "mp4",
    };
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
}

function supportedWebmMime(): string | null {
  if (!("MediaRecorder" in window)) return null;
  const candidates = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
  ];
  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime)) ?? null;
}

async function renderMediaRecorder(
  data: RaceData,
  width: number,
  height: number,
  onProgress: (progress: number) => void,
  signal: AbortSignal,
): Promise<VideoOutput> {
  const mimeType = supportedWebmMime();
  if (!mimeType) {
    throw new Error("This browser supports neither WebCodecs nor a WebM recorder.");
  }
  const canvas = createCanvas(width, height);
  canvas.style.position = "fixed";
  canvas.style.left = "-10000px";
  canvas.style.top = "0";
  document.body.appendChild(canvas);
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) {
    canvas.remove();
    throw new Error("This browser could not create a video canvas.");
  }
  const stream = canvas.captureStream(FPS);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 6_500_000,
  });
  const chunks: Blob[] = [];

  try {
    const stopped = new Promise<Blob>((resolve, reject) => {
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder.onerror = () => reject(new Error("The WebM recorder stopped unexpectedly."));
      recorder.onstop = () =>
        resolve(new Blob(chunks, { type: mimeType.split(";")[0] }));
    });

    drawVideoFrame(context, width, height, data, 0);
    recorder.start(500);
    const start = performance.now();
    await new Promise<void>((resolve, reject) => {
      const tick = (now: number) => {
        if (signal.aborted) {
          recorder.stop();
          reject(new DOMException("Video render cancelled.", "AbortError"));
          return;
        }
        const elapsed = Math.min((now - start) / 1000, VIDEO_DURATION_SECONDS);
        drawVideoFrame(context, width, height, data, elapsed);
        onProgress(elapsed / VIDEO_DURATION_SECONDS);
        if (elapsed >= VIDEO_DURATION_SECONDS) {
          recorder.stop();
          resolve();
        } else {
          requestAnimationFrame(tick);
        }
      };
      requestAnimationFrame(tick);
    });
    const blob = await stopped;
    return { blob, extension: "webm" };
  } finally {
    stream.getTracks().forEach((track) => track.stop());
    canvas.remove();
  }
}

export async function renderRaceVideo(
  data: RaceData,
  format: VideoFormat,
  onProgress: (progress: number) => void,
  signal: AbortSignal,
): Promise<VideoOutput> {
  abortIfNeeded(signal);
  const { width, height } =
    format === "vertical"
      ? { width: 1080, height: 1920 }
      : { width: 1080, height: 1080 };
  const config = await selectMp4Codec(width, height);
  if (config) {
    try {
      return await renderWebCodecs(data, width, height, config, onProgress, signal);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      console.warn("WebCodecs render failed; using MediaRecorder fallback.", error);
    }
  }
  return renderMediaRecorder(data, width, height, onProgress, signal);
}
