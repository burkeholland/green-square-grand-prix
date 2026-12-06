import { Flag, LoaderCircle, Volume2, VolumeX } from "lucide-react";
import { SceneryMotionButton } from "../components/SceneryMotion";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ContributionGrid } from "../components/ContributionGrid";
import { Logo } from "../components/Logo";
import { RaceCanvas } from "../components/RaceCanvas";
import {
  fetchRaceData,
  raceQueryString,
  readRaceQuery,
  type RaceRequestError,
} from "../lib/apiClient";
import { playRaceTone } from "../lib/raceAudio";
import { createRaceFrame, formatCompactRange, formatNumber } from "../lib/raceMath";
import type { RaceData, RaceQuery } from "../types";
import { FinishPage } from "./FinishPage";

type LocationState = { race?: RaceData } | null;
type RacePhase = "loading" | "countdown" | "racing" | "finish" | "error";
const RACE_DURATION_MS = 30_000;
const raceDate = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export function RacePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const routeState = location.state as LocationState;
  const query = useMemo<RaceQuery | null>(() => {
    try {
      return readRaceQuery(location.search);
    } catch {
      return null;
    }
  }, [location.search]);
  const [data, setData] = useState<RaceData | null>(routeState?.race ?? null);
  const [phase, setPhase] = useState<RacePhase>(routeState?.race ? "countdown" : "loading");
  const [countdown, setCountdown] = useState(3);
  const [launching, setLaunching] = useState(false);
  const [progress, setProgress] = useState(0);
  const [runout, setRunout] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const [leadCallout, setLeadCallout] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const calloutTimer = useRef<number | null>(null);
  const lastCalloutAtRef = useRef(0);
  const soundOnRef = useRef(soundOn);
  soundOnRef.current = soundOn;

  useEffect(() => {
    if (!query) {
      setError("This replay link is incomplete.");
      setPhase("error");
      return;
    }
    const stateRace = routeState?.race;
    if (stateRace) {
      setData(stateRace);
      setPhase("countdown");
      return;
    }
    abortRef.current = new AbortController();
    fetchRaceData(query, abortRef.current.signal)
      .then((race) => {
        setData(race);
        setPhase("countdown");
      })
      .catch((requestError: RaceRequestError | Error) => {
        if (requestError.name === "AbortError") return;
        setError(requestError.message);
        setPhase("error");
      });
    return () => abortRef.current?.abort();
  }, [query, routeState?.race]);

  useEffect(() => {
    if (phase !== "countdown" || !data?.players.some((player) => player.total > 0)) return;
    setCountdown(3);
    let nextCount = 3;
    if (soundOnRef.current) playRaceTone("countdown");
    const counts = window.setInterval(() => {
      nextCount -= 1;
      setCountdown(Math.max(nextCount, 0));
      if (nextCount <= 0) {
        window.clearInterval(counts);
        if (soundOnRef.current) playRaceTone("go");
        // the grids lie back and become the slope as the race starts
        setLaunching(true);
        setPhase("racing");
      } else if (soundOnRef.current) {
        playRaceTone("countdown");
      }
    }, 1_000);
    return () => window.clearInterval(counts);
  }, [phase, data]);

  useEffect(() => {
    if (!launching) return;
    const done = window.setTimeout(() => setLaunching(false), 900);
    return () => window.clearTimeout(done);
  }, [launching]);

  useEffect(() => {
    if (phase !== "racing") return;
    const start = performance.now();
    let animation = 0;
    let flagged = false;
    const advance = (now: number) => {
      const elapsed = now - start;
      const nextProgress = Math.min(elapsed / RACE_DURATION_MS, 1);
      setProgress(nextProgress);
      if (nextProgress >= 1) {
        if (!flagged && soundOnRef.current) playRaceTone("finish");
        flagged = true;
        setRunout(Math.min(1, (elapsed - RACE_DURATION_MS) / 3_000));
        if (elapsed >= RACE_DURATION_MS + 3_200) {
          setPhase("finish");
          return;
        }
      }
      animation = requestAnimationFrame(advance);
    };
    animation = requestAnimationFrame(advance);
    return () => {
      cancelAnimationFrame(animation);
    };
  }, [phase]);

  useEffect(
    () => () => {
      if (calloutTimer.current) window.clearTimeout(calloutTimer.current);
    },
    [],
  );

  const showLeadChange = (login: string | null) => {
    if (!login || progress < 0.03 || phase !== "racing") return;
    if (performance.now() - lastCalloutAtRef.current < 2_500) return;
    lastCalloutAtRef.current = performance.now();
    setLeadCallout(login);
    if (soundOnRef.current) playRaceTone("lead");
    if (calloutTimer.current) window.clearTimeout(calloutTimer.current);
    calloutTimer.current = window.setTimeout(() => setLeadCallout(null), 1_700);
  };

  if (phase === "loading" || (!data && phase !== "error")) {
    return (
      <main className="race-loading">
        <Logo />
        <h1>Heading to the start gate</h1>
        <LoaderCircle className="spin" size={24} aria-label="Loading race" />
      </main>
    );
  }

  if (phase === "error" || !query) {
    return (
      <main className="race-error-page">
        <Logo />
        <div className="race-error-card">
          <span className="error-flag"><Flag size={28} /></span>
          <h1>We couldn’t start this race.</h1>
          <p>{error ?? "Check the replay link and try again."}</p>
          <div className="button-row">
            <button className="primary-button" onClick={() => navigate("/")}>
              Edit the lineup
            </button>
            {query && (
              <button
                className="secondary-button"
                onClick={() =>
                  navigate(`/race?${raceQueryString({ ...query, demo: true })}`, {
                    replace: true,
                    state: null,
                  })
                }
              >
                Run a demo
              </button>
            )}
          </div>
        </div>
      </main>
    );
  }

  if (!data) return null;
  if (!data.players.some((player) => player.total > 0)) {
    return (
      <main className="race-error-page">
        <Logo />
        <section className="race-error-card">
          <Flag aria-hidden="true" />
          <h1>No contributions in this window.</h1>
          <p>Try a date range when at least one skier contributed.</p>
          <button className="primary-button" onClick={() => navigate("/", { state: { raceSetup: query } })}>Edit the lineup</button>
        </section>
      </main>
    );
  }
  if (phase === "finish") {
    return (
      <FinishPage
        data={data}
        query={query}
        onRaceAgain={() => navigate("/", { state: { raceSetup: query } })}
      />
    );
  }

  const frame = createRaceFrame(data, progress);
  const currentDate = new Date(`${frame.currentDate}T00:00:00Z`);
  const flag = progress === 1;

  return (
    <main className="race-page">
      <header className="race-header">
        <Logo compact />
        <div className="race-context">
          {data.source === "demo" && <span className="demo-tag">Demo</span>}
        </div>
        <div className="race-header-progress">
          <div
            className="race-progress-track"
            role="progressbar"
            aria-label="Race progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
          >
            <span style={{ width: `${progress * 100}%` }} />
          </div>
        </div>
        <div className="scenery-actions">
          <SceneryMotionButton />
          <button
            type="button"
            className="race-sound-button"
            onClick={() => setSoundOn((current) => !current)}
            aria-label={soundOn ? "Mute race sounds" : "Turn on race sounds"}
          >
            {soundOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
        </div>
      </header>

      <section className="race-stage" aria-label="Downhill ski course">
        <div className="race-month">
          <strong>{flag ? `${frame.leaderLogin} wins.` : raceDate.format(currentDate)}</strong>
        </div>
        <RaceCanvas frame={frame} runout={runout} onLeaderChange={showLeadChange} />
        <div className="race-stage-actions">
          <button
            type="button"
            onClick={() => {
              setProgress(1);
              setPhase("finish");
            }}
          >
            Skip to finish
          </button>
        </div>

        {(phase === "countdown" || (launching && phase === "racing")) && (
          <div className={`countdown${launching ? " countdown--launch" : ""}`}>
            <strong key={countdown} aria-live="assertive">{phase === "countdown" ? countdown : ""}</strong>
            <div className="square-sheet" style={{ "--rows": data.players.length } as CSSProperties}>
              <p className="square-sheet-caption">Green squares · {formatCompactRange(data.from, data.to)}</p>
              {data.players.map((player) => (
                <div className="square-row" key={player.login}>
                  <span className="square-row-name" style={{ color: player.color }}>{player.login}</span>
                  <ContributionGrid days={player.days} />
                  <span className="square-row-total">{formatNumber(player.total)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {leadCallout && leadCallout === frame.leaderLogin && phase === "racing" && !flag && (
          <div className="lead-callout" key={leadCallout} role="status">
            <strong>{leadCallout}</strong> takes the lead
          </div>
        )}
      </section>
    </main>
  );
}
