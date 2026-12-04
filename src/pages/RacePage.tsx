import { Flag, LoaderCircle, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Logo } from "../components/Logo";
import { RaceCanvas } from "../components/RaceCanvas";
import {
  fetchRaceData,
  raceQueryString,
  readRaceQuery,
  type RaceRequestError,
} from "../lib/apiClient";
import { playRaceTone } from "../lib/raceAudio";
import { createRaceFrame } from "../lib/raceMath";
import type { RaceData, RaceQuery } from "../types";
import { FinishPage } from "./FinishPage";

type LocationState = { race?: RaceData } | null;
type RacePhase = "loading" | "countdown" | "racing" | "finish" | "error";
const RACE_DURATION_MS = 30_000;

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
  const [progress, setProgress] = useState(0);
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
    if (phase !== "countdown") return;
    setCountdown(3);
    let nextCount = 3;
    if (soundOnRef.current) playRaceTone("countdown");
    const counts = window.setInterval(() => {
      nextCount -= 1;
      setCountdown(Math.max(nextCount, 0));
      if (nextCount <= 0) {
        window.clearInterval(counts);
        if (soundOnRef.current) playRaceTone("go");
        setPhase("racing");
      } else if (soundOnRef.current) {
        playRaceTone("countdown");
      }
    }, 1_000);
    return () => window.clearInterval(counts);
  }, [phase]);

  useEffect(() => {
    if (phase !== "racing") return;
    const start = performance.now();
    let animation = 0;
    let finishTimer = 0;
    const advance = (now: number) => {
      const nextProgress = Math.min((now - start) / RACE_DURATION_MS, 1);
      setProgress(nextProgress);
      if (nextProgress >= 1) {
        if (soundOnRef.current) playRaceTone("finish");
        finishTimer = window.setTimeout(() => setPhase("finish"), 220);
        return;
      }
      animation = requestAnimationFrame(advance);
    };
    animation = requestAnimationFrame(advance);
    return () => {
      cancelAnimationFrame(animation);
      if (finishTimer) window.clearTimeout(finishTimer);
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
    setLeadCallout(`${login} takes the lead!`);
    if (soundOnRef.current) playRaceTone("lead");
    if (calloutTimer.current) window.clearTimeout(calloutTimer.current);
    calloutTimer.current = window.setTimeout(() => setLeadCallout(null), 1_700);
  };

  if (phase === "loading" || (!data && phase !== "error")) {
    return (
      <main className="race-loading">
        <Logo />
        <div className="loading-car" aria-hidden="true">🏁</div>
        <h1>Setting the grid</h1>
        <p>Collecting every green square…</p>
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
              Edit the grid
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
  const currentMonth = Number.isNaN(currentDate.getTime())
    ? ""
    : new Intl.DateTimeFormat("en", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(currentDate);

  return (
    <main className="race-page">
      <header className="race-header">
        <Logo compact />
        <div className="race-context">
          <span>Alpine Winter</span>
          <span aria-hidden="true">·</span>
          <strong>{data.source === "demo" ? "Demo race" : "Live contributions"}</strong>
        </div>
        <div className="race-header-progress">
          <span>{Math.round(progress * 100)}%</span>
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
        <button
          type="button"
          className="race-sound-button"
          onClick={() => setSoundOn((current) => !current)}
          aria-label={soundOn ? "Mute race sounds" : "Turn on race sounds"}
        >
          {soundOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
      </header>

      <section className="race-stage" aria-label="Race track">
        <div className="race-month">
          <span>Racing through</span>
          <strong>{currentMonth}</strong>
        </div>
        <RaceCanvas data={data} progress={progress} onLeaderChange={showLeadChange} />
        <div className="race-stage-actions">
          <span>{data.players.length} drivers · {frame.dayIndex + 1} race days</span>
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

        {phase === "countdown" && (
          <div className="countdown" aria-live="assertive">
            <span>Ready your engines</span>
            <strong key={countdown}>{countdown}</strong>
          </div>
        )}
        {leadCallout && phase === "racing" && (
          <div className="lead-callout" key={leadCallout} role="status">
            <Flag size={18} fill="currentColor" />
            <span>Lead change!</span>
            <strong>{leadCallout.replace(" takes the lead!", "")}</strong>
          </div>
        )}
      </section>
    </main>
  );
}
