import { Check, Film, Link2, RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";
import { SkierArt } from "../components/SkierArt";
import { Logo } from "../components/Logo";
import { SceneryCanvas } from "../components/SceneryCanvas";
import { SceneryMotionButton } from "../components/SceneryMotion";
import { VideoDialog } from "../components/VideoDialog";
import { raceReplayUrl } from "../lib/apiClient";
import { formatCompactRange, formatNumber, stableRankPlayers } from "../lib/raceMath";
import { copyText } from "../lib/share";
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
  const [videoOpen, setVideoOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const nativeShare =
    typeof navigator.share === "function" &&
    window.matchMedia?.("(pointer: coarse)").matches;

  const shareLink = async () => {
    const url = raceReplayUrl(query);
    if (nativeShare) {
      try {
        await navigator.share({ title: `${winner.login} wins the Green Square Grand Prix`, url });
      } catch (error) {
        if (!(error instanceof Error && error.name === "AbortError")) {
          setToast("This device could not open the share menu.");
        }
      }
      return;
    }
    try {
      await copyText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1_800);
    } catch {
      setToast("This browser blocked clipboard access.");
    }
  };

  const podium = [ranked[1], ranked[0], ranked[2]].filter(Boolean);

  return (
    <main className="finish-page" data-testid="finish-screen">
      <SceneryCanvas className="finish-backdrop" at="finish" />
      <div className="finish-shade" />
      <header className="finish-header">
        <Logo />
        <div className="scenery-actions">
          <SceneryMotionButton />
        </div>
      </header>

      <section className="finish-content">
        <div className="winner-lockup">
          <h1>{winner.login} wins.</h1>
          <p>
            <strong>{formatNumber(winner.total)}</strong> contributions ·{" "}
            {formatCompactRange(data.from, data.to)}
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
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          {ranked.length > 3 && (
            <aside className="standings-card" aria-label="Remaining finishers">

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

            </aside>
          )}
        </div>

        <div className="finish-actions">
          <button className="primary-button finish-primary" onClick={() => setVideoOpen(true)}>
            <Film size={20} />
            Share video
          </button>
          <button className="finish-action" onClick={shareLink}>
            {copied ? <Check size={19} /> : <Link2 size={19} />}
            {copied ? "Link copied" : nativeShare ? "Share link" : "Copy link"}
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


      {videoOpen && <VideoDialog data={data} onClose={() => setVideoOpen(false)} />}
    </main>
  );
}
