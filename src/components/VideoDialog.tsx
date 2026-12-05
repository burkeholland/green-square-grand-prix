import {
  Check,
  Download,
  Film,
  LoaderCircle,
  Square,
  RectangleVertical,
  Share2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useDialogFocus } from "../hooks/useDialogFocus";
import { renderRaceVideo } from "../video/renderRaceVideo";
import { downloadBlob } from "../lib/share";
import type { RaceData, VideoFormat } from "../types";

interface VideoDialogProps {
  data: RaceData;
  onClose: () => void;
}

interface RenderedVideo {
  blob: Blob;
  url: string;
  extension: "mp4" | "webm";
}

const formats: Array<{ id: VideoFormat; label: string }> = [
  { id: "vertical", label: "Vertical" },
  { id: "square", label: "Square" },
];

export function VideoDialog({ data, onClose }: VideoDialogProps) {
  const [format, setFormat] = useState<VideoFormat>("vertical");
  const [progress, setProgress] = useState(0);
  const [rendering, setRendering] = useState(false);
  const [video, setVideo] = useState<RenderedVideo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const dialogRef = useRef<HTMLElement>(null);
  useDialogFocus(dialogRef);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (video?.url) URL.revokeObjectURL(video.url);
    };
  }, [video?.url]);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        abortRef.current?.abort();
        onClose();
      }
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const chooseFormat = (next: VideoFormat) => {
    if (rendering) return;
    if (video) URL.revokeObjectURL(video.url);
    setVideo(null);
    setProgress(0);
    setError(null);
    setFormat(next);
  };

  const generate = async () => {
    if (rendering) return;
    setRendering(true);
    setError(null);
    setProgress(0.02);
    abortRef.current = new AbortController();
    try {
      const output = await renderRaceVideo(data, format, setProgress, abortRef.current.signal);
      setVideo({
        blob: output.blob,
        extension: output.extension,
        url: URL.createObjectURL(output.blob),
      });
      setProgress(1);
    } catch (renderError) {
      if (renderError instanceof Error && renderError.name === "AbortError") return;
      setError(
        renderError instanceof Error
          ? renderError.message
          : "The video could not be rendered.",
      );
    } finally {
      setRendering(false);
    }
  };

  const save = () => {
    if (!video) return;
    downloadBlob(
      video.blob,
      `green-square-grand-prix-${format}.${video.extension}`,
    );
  };

  const videoFile = video
    ? new File([video.blob], `green-square-grand-prix-${format}.${video.extension}`, {
        type: video.blob.type,
      })
    : null;
  const canShareFile = Boolean(videoFile && navigator.canShare?.({ files: [videoFile] }));

  const share = async () => {
    if (!videoFile) return;
    const file = videoFile;
    if (canShareFile) {
      try {
        await navigator.share({
          title: "Green Square Grand Prix",
          text: "A friendly race powered by GitHub contributions.",
          files: [file],
        });
        return;
      } catch (shareError) {
        if (shareError instanceof Error && shareError.name === "AbortError") return;
      }
    }
    save();
  };

  return (
    <div className="modal-backdrop modal-backdrop--video" role="presentation">
      <section
        ref={dialogRef}
        className="video-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="video-title"
      >
        <button
          className="modal-close"
          onClick={() => {
            abortRef.current?.abort();
            onClose();
          }}
          aria-label={rendering ? "Cancel video rendering" : "Close video studio"}
        >
          <X size={19} />
        </button>
        <div className="video-dialog__intro">
          <h2 id="video-title">Share video</h2>
        </div>

        <div className="video-format-grid" role="radiogroup" aria-label="Video format">
          {formats.map((option) => (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={format === option.id}
              className={`format-card ${format === option.id ? "is-selected" : ""}`}
              onClick={() => chooseFormat(option.id)}
              disabled={rendering}
            >
              <span className={`format-shape format-shape--${option.id}`} aria-hidden="true">
                {option.id === "vertical" ? (
                  <RectangleVertical size={24} />
                ) : (
                  <Square size={22} />
                )}
              </span>
              <strong>{option.label}</strong>
              {format === option.id && <Check className="format-check" size={17} />}
            </button>
          ))}
        </div>

        <div className="video-preview">
          {video ? (
            <video
              src={video.url}
              controls
              playsInline
              aria-label="Generated race replay preview"
            />
          ) : (
            <div className={`video-preview__empty video-preview__empty--${format}`}>
              <span className="preview-play"><Film size={28} /></span>
            </div>
          )}
          {rendering && (
            <div className="render-overlay" role="status" aria-live="polite">
              <LoaderCircle className="spin" size={34} />

              <span>{Math.round(progress * 100)}%</span>
              <div className="render-progress">
                <i style={{ width: `${Math.max(2, progress * 100)}%` }} />
              </div>
            </div>
          )}
        </div>

        {error && <p className="form-message form-message--error">{error}</p>}
        <div className="video-dialog__actions">
          {video ? (
            <>
              <button className="primary-button" onClick={save}>
                <Download size={18} />
                Download
              </button>
              {canShareFile && (
                <button className="secondary-button" onClick={share}>
                  <Share2 size={18} />
                  Share
                </button>
              )}
            </>
          ) : (
            <button
              className="primary-button primary-button--wide"
              onClick={generate}
              disabled={rendering}
            >
              {rendering ? (
                <>
                  <LoaderCircle className="spin" size={18} />
                  Rendering video
                </>
              ) : (
                <>
                  <Film size={18} />
                  Make video
                </>
              )}
            </button>
          )}

        </div>
      </section>
    </div>
  );
}
