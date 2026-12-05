import {
  Check,
  Copy,
  Download,
  Film,
  Flag,
  Medal,
  RotateCcw,
  Share2,
  Sparkles,
} from "lucide-react";
import { useMemo, useState } from "react";
import { SkierArt } from "../components/SkierArt";
import { Logo } from "../components/Logo";
import { SceneryCanvas } from "../components/SceneryCanvas";
import { SceneryMotionButton } from "../components/SceneryMotion";
import { ShareSheet } from "../components/ShareSheet";
import { VideoDialog } from "../components/VideoDialog";
import { raceQueryString, raceReplayUrl } from "../lib/apiClient";
import { formatCompactRange, formatNumber, stableRankPlayers } from "../lib/raceMath";
import { copyText, downloadUrl } from "../lib/share";
import type { RaceData, RaceQuery } from "../types";

interface FinishPageProps {
  data: RaceData;
  query: RaceQuery;
  onRaceAgain: () => void;
}

export function FinishPage({ data, query, onRaceAgain }: FinishPageProps) {
  const ranked = useMemo(() => stableRankPlayers(data.players), [data.players]);
  const winner = ranked[0];
  const [copied, setCopied] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const [cardBusy, setCardBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const copyReplay = async () => {
    try {
      await copyText(raceReplayUrl(query));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1_800);
    } catch {
      setToast("This browser blocked clipboard access.");
    }
  };

  const downloadCard = async () => {
    setCardBusy(true);
    try {
      await downloadUrl(
        cardUrl,
        `green-square-grand-prix-${data.from}-${data.to}.png`,
      );
    } catch (error) {
      setToast(error instanceof Error ? error.message : "The card could not be downloaded.");
    } finally {
      setCardBusy(false);
    }
  };

  const podium = [ranked[1], ranked[0], ranked[2]].filter(Boolean);
  const cardUrl = `/api/card?${raceQueryString(query)}`;

  return (
    <main className="finish-page" data-testid="finish-screen">
      <link rel="preload" href={cardUrl} as="image" />
      <SceneryCanvas className="finish-backdrop" at="finish" />
      <div className="finish-shade" />
      <header className="finish-header">
        <Logo />
        <div className="finish-meta">
          <span>{data.source === "demo" ? "Demo finish" : "Live contributions"}</span>
          <i />
          <span>{formatCompactRange(data.from, data.to)}</span>
        </div>
        <div className="scenery-actions">
          <SceneryMotionButton />
          <button
            className="icon-text-button icon-text-button--cream"
            onClick={() => setShareOpen(true)}
          >
            <Share2 size={17} />
            Share
          </button>
        </div>
      </header>

      <section className="finish-content">
        <div className="finish-kicker">
          <Sparkles size={15} />
          The checkered flag is out
        </div>
        <div className="winner-lockup">
          <h1>{winner.login} wins.</h1>
          <p>
            <strong>{formatNumber(winner.total)}</strong> contributions. One very
            friendly victory.
          </p>
        </div>

        <div className="finish-grid">
          <div className="podium-wrap">
            <div className="podium-stage">
              {podium.map((player) => {
                const place = ranked.findIndex((entry) => entry.login === player.login) + 1;
                return (
                  <article
                    className={`podium-player podium-player--${place}`}
                    key={player.login}
                  >
                    {place === 1 && (
                      <span className="winner-crown" aria-label="Winner">
                        <Medal size={24} />
                      </span>
                    )}
                    <SkierArt
                      color={player.color}
                      bib={data.players.indexOf(player) + 1}
                      className="podium-skier"
                    />
                    <div className="podium-nameplate">
                      <span>@{player.login}</span>
                      <strong>{formatNumber(player.total)}</strong>
                    </div>
                    <div className="podium-block">
                      <span>{place}</span>
                      <small>{place === 1 ? "winner" : place === 2 ? "runner-up" : "third"}</small>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          {ranked.length > 3 && (
            <aside className="standings-card" aria-label="Remaining finishers">
              <div className="standings-heading">
                <span>The rest of the field</span>
                <Flag size={17} />
              </div>
              <ol start={4}>
                {ranked.slice(3).map((player, index) => (
                  <li key={player.login}>
                    <span className="standing-rank">{index + 4}</span>
                    <img src={player.avatarUrl} alt="" loading="lazy" />
                    <span className="standing-user">@{player.login}</span>
                    <strong>{formatNumber(player.total)}</strong>
                  </li>
                ))}
              </ol>
              <div className="standings-note">
                <span className="tiny-pixel" />
                Public contributions, {formatCompactRange(data.from, data.to)}
              </div>
            </aside>
          )}
        </div>

        <div className="finish-actions">
          <button className="primary-button finish-primary" onClick={() => setVideoOpen(true)}>
            <Film size={20} />
            Create share video
            <span>18 sec</span>
          </button>
          <button className="finish-action" onClick={downloadCard} disabled={cardBusy}>
            <Download size={19} />
            {cardBusy ? "Rendering card…" : "Save social card"}
          </button>
          <button className="finish-action" onClick={copyReplay}>
            {copied ? <Check size={19} /> : <Copy size={19} />}
            {copied ? "Replay link copied" : "Copy replay link"}
          </button>
          <button className="finish-action" onClick={onRaceAgain}>
            <RotateCcw size={18} />
            Race again
          </button>
        </div>
        {toast && (
          <button
            className="finish-toast"
            role="status"
            onClick={() => setToast(null)}
          >
            {toast} · Dismiss
          </button>
        )}
      </section>

      {shareOpen && <ShareSheet data={data} query={query} onClose={() => setShareOpen(false)} />}
      {videoOpen && <VideoDialog data={data} onClose={() => setVideoOpen(false)} />}
    </main>
  );
}
