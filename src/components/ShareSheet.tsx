import { Check, Copy, Download, Link2, LoaderCircle, Share2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useDialogFocus } from "../hooks/useDialogFocus";
import { raceQueryString, raceReplayUrl } from "../lib/apiClient";
import { stableRankPlayers } from "../lib/raceMath";
import { downloadUrl, copyText } from "../lib/share";
import type { RaceData, RaceQuery } from "../types";

interface ShareSheetProps {
  data: RaceData;
  query: RaceQuery;
  onClose: () => void;
}

export function ShareSheet({ data, query, onClose }: ShareSheetProps) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cardLoaded, setCardLoaded] = useState(false);
  const dialogRef = useRef<HTMLElement>(null);
  useDialogFocus(dialogRef);
  const cardUrl = useMemo(
    () => `/api/card?${raceQueryString(query)}`,
    [query],
  );
  const replayUrl = raceReplayUrl(query);
  const winner = stableRankPlayers(data.players)[0];

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const copyReplay = async () => {
    try {
      await copyText(replayUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1_800);
    } catch (copyError) {
      setError(copyError instanceof Error ? copyError.message : "The link could not be copied.");
    }
  };

  const shareResult = async () => {
    if (!navigator.share) {
      await copyReplay();
      return;
    }
    try {
      await navigator.share({
        title: `${winner.login} won the Green Square Grand Prix`,
        text: "A friendly race powered by GitHub green squares.",
        url: replayUrl,
      });
    } catch (shareError) {
      if (shareError instanceof Error && shareError.name === "AbortError") return;
      setError("This device could not open the share menu.");
    }
  };

  const downloadCard = async () => {
    setBusy(true);
    setError(null);
    try {
      await downloadUrl(cardUrl, `green-square-grand-prix-${data.from}-${data.to}.png`);
    } catch (downloadError) {
      setError(
        downloadError instanceof Error
          ? downloadError.message
          : "The social card could not be downloaded.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        ref={dialogRef}
        className="share-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button className="modal-close" onClick={onClose} aria-label="Close sharing">
          <X size={19} />
        </button>
        <div className="eyebrow">Take the podium with you</div>
        <h2 id="share-title">Share the finish</h2>
        <p className="share-sheet__lede">
          The same result, ready for group chats, feeds, and friendly rematches.
        </p>
        <div className="card-preview-frame">
          <img
            src={cardUrl}
            alt="Preview of the race result social card"
            onLoad={() => setCardLoaded(true)}
            onError={() => setError("The card preview could not be rendered.")}
          />
          {!cardLoaded && !error && (
            <div className="card-preview-loading" role="status">
              <LoaderCircle className="spin" size={22} />
              Rendering 1200 × 630 card
            </div>
          )}
          <span>1200 × 630</span>
        </div>
        {error && <p className="form-message form-message--error">{error}</p>}
        <div className="share-actions-grid">
          <button className="primary-button" onClick={shareResult}>
            <Share2 size={18} />
            Share result
          </button>
          <button className="secondary-button" onClick={downloadCard} disabled={busy}>
            <Download size={18} />
            {busy ? "Rendering…" : "Download card"}
          </button>
        </div>
        <div className="replay-link-row">
          <Link2 size={17} aria-hidden="true" />
          <span>{replayUrl}</span>
          <button type="button" onClick={copyReplay}>
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </section>
    </div>
  );
}
