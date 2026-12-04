import {
  ArrowRight,
  CalendarDays,
  Check,
  CircleHelp,
  Flag,
  LoaderCircle,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useDialogFocus } from "../hooks/useDialogFocus";
import { useLocation, useNavigate } from "react-router-dom";
import { Logo } from "../components/Logo";
import { SkierArt } from "../components/SkierArt";
import { SceneryCanvas } from "../components/SceneryCanvas";
import { SceneryMotionButton } from "../components/SceneryMotion";
import {
  fetchRaceData,
  RaceRequestError,
  raceQueryString,
} from "../lib/apiClient";
import { primeRaceAudio } from "../lib/raceAudio";
import { addDays, BIB_COLORS, parseIsoDate, todayIso } from "../lib/raceMath";
import type { RaceQuery } from "../types";

const suggestedSkiers = ["burkeholland", "octocat", "sindresorhus", "torvalds"];

export function LobbyPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const raceSetup = (
    location.state as { raceSetup?: RaceQuery } | null
  )?.raceSetup;
  const abortRef = useRef<AbortController | null>(null);
  const today = todayIso();
  const [skiers, setSkiers] = useState<string[]>(
    raceSetup?.users ?? suggestedSkiers,
  );
  const [from, setFrom] = useState(
    raceSetup?.from ?? addDays(today, -29),
  );
  const [to, setTo] = useState(raceSetup?.to ?? today);
  const [activePreset, setActivePreset] = useState<
    "month" | "year" | "all" | null
  >(raceSetup ? null : "month");
  const [loading, setLoading] = useState<"live" | "demo" | null>(null);
  const [invalidLogins, setInvalidLogins] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<number, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [showFaq, setShowFaq] = useState(false);
  const faqRef = useRef<HTMLElement>(null);
  useDialogFocus(faqRef, showFaq);

  useEffect(() => {
    if (!showFaq) return;
    const closeFaq = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowFaq(false);
    };
    document.addEventListener("keydown", closeFaq);
    return () => document.removeEventListener("keydown", closeFaq);
  }, [showFaq]);

  const updateSkier = (index: number, value: string) => {
    setSkiers((current) =>
      current.map((skier, skierIndex) => (skierIndex === index ? value : skier)),
    );
    setFieldErrors((current) => ({ ...current, [index]: "" }));
    setFormError(null);
  };

  const removeSkier = (index: number) => {
    setSkiers((current) => current.filter((_, skierIndex) => skierIndex !== index));
    setFieldErrors({});
    setFormError(null);
  };

  const applyPreset = (preset: "month" | "year" | "all") => {
    const ranges = {
      month: { from: addDays(today, -29), to: today },
      year: { from: `${new Date(`${today}T00:00:00Z`).getUTCFullYear()}-01-01`, to: today },
      all: { from: "2008-01-01", to: today },
    };
    setFrom(ranges[preset].from);
    setTo(ranges[preset].to);
    setActivePreset(preset);
    setFormError(null);
  };

  const startRace = async (demo: boolean) => {
    const cleanSkiers = skiers.map((skier) => skier.trim()).filter(Boolean);
    const errors: Record<number, string> = {};
    skiers.forEach((skier, index) => {
      if (!skier.trim()) errors[index] = "Enter a GitHub username.";
    });
    const normalized = cleanSkiers.map((skier) => skier.toLowerCase());
    const duplicate = normalized.find((skier, index) => normalized.indexOf(skier) !== index);
    if (duplicate) {
      skiers.forEach((skier, index) => {
        if (skier.trim().toLowerCase() === duplicate) errors[index] = "Each skier must be unique.";
      });
    }
    if (cleanSkiers.length < 1 || cleanSkiers.length > 10) {
      setFormError("Add between 1 and 10 GitHub skiers.");
    }
    let dateError: string | null = null;
    try {
      if (parseIsoDate(from) > parseIsoDate(to)) {
        dateError = "The start date must come before the finish date.";
      }
    } catch {
      dateError = "Choose a valid start and finish date.";
    }
    if (
      Object.keys(errors).length > 0 ||
      dateError ||
      cleanSkiers.length < 1 ||
      cleanSkiers.length > 10
    ) {
      setFieldErrors(errors);
      if (dateError) setFormError(dateError);
      return;
    }

    const query: RaceQuery = {
      users: cleanSkiers,
      from,
      to,
      world: "alpine",
      demo,
    };
    setLoading(demo ? "demo" : "live");
    setInvalidLogins([]);
    setFieldErrors({});
    setFormError(null);
    abortRef.current?.abort();
    abortRef.current = new AbortController();
    await primeRaceAudio().catch(() => undefined);

    try {
      const data = await fetchRaceData(query, abortRef.current.signal);
      navigate(`/race?${raceQueryString(query)}`, {
        state: { race: data },
      });
    } catch (error) {
      if (error instanceof RaceRequestError && error.code !== "UNKNOWN_ERROR") {
        const invalid = error.invalidLogins.map((login) => login.toLowerCase());
        setInvalidLogins(invalid);
        setFieldErrors(
          Object.fromEntries(
            skiers
              .map((skier, index) => [
                index,
                invalid.includes(skier.trim().toLowerCase())
                  ? "GitHub did not find this user."
                  : "",
              ])
              .filter((entry) => entry[1]),
          ),
        );
        setFormError(error.message);
      } else {
        setFormError(
          error instanceof Error ? error.message : "The race could not be loaded.",
        );
      }
    } finally {
      setLoading(null);
    }
  };

  const startDisabled = loading !== null;

  return (
    <main className="lobby-page">
      <SceneryCanvas className="lobby-backdrop" />
      <div className="lobby-vignette" aria-hidden="true" />
      <header className="lobby-header">
        <Logo />
        <div className="scenery-actions">
          <SceneryMotionButton />
          <button
            type="button"
            className="icon-text-button"
            onClick={() => setShowFaq(true)}
          >
            <CircleHelp size={18} />
            How it works
          </button>
        </div>
      </header>

      <section className="lobby-content" aria-labelledby="lobby-title">
        <div className="lobby-intro">
          <div className="eyebrow">
            <Flag size={14} fill="currentColor" />
            Alpine Downhill · Run 01
          </div>
          <h1 id="lobby-title">
            Race your
            <span>green squares.</span>
          </h1>
          <p>
            Pick your skiers. Their GitHub contributions decide who pulls ahead on a 30-second downhill run.
          </p>
          <SkierArt className="lobby-racer" color="#e6534f" bib={1} />
        </div>

        <form
          className="race-setup-card"
          onSubmit={(event) => {
            event.preventDefault();
            void startRace(false);
          }}
          noValidate
        >
          <h2>Who’s skiing?</h2>
          <p className="card-description">Add 1–10 GitHub usernames.</p>

          <div className="skier-grid">
            {skiers.map((skier, index) => {
              const invalid = invalidLogins.includes(skier.toLowerCase());
              return (
                <div className="skier-row-wrap" key={index}>
                  <div
                    className={`skier-row ${
                      fieldErrors[index] || invalid ? "skier-row--error" : ""
                    }`}
                  >
                    <span className="skier-number" style={{ backgroundColor: BIB_COLORS[index] }}>{index + 1}</span>
                    <span className="skier-portrait" aria-hidden="true">
                      {(skier.trim()[0] ?? "·").toUpperCase()}
                      <img
                        key={skier}
                        className="skier-avatar"
                        src={`https://github.com/${encodeURIComponent(skier || "octocat")}.png?size=96`}
                        alt=""
                        loading="lazy"
                        onError={(event) => { event.currentTarget.hidden = true; }}
                      />
                    </span>
                    <label className="sr-only" htmlFor={`skier-${index}`}>
                      Skier {index + 1} GitHub username
                    </label>
                    <input
                      id={`skier-${index}`}
                      value={skier}
                      placeholder="github-username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      onChange={(event) => updateSkier(index, event.target.value)}
                      aria-invalid={Boolean(fieldErrors[index] || invalid)}
                      aria-describedby={
                        fieldErrors[index] ? `skier-error-${index}` : undefined
                      }
                    />
                    {skiers.length > 1 && (
                      <button
                        type="button"
                        className="remove-skier"
                        onClick={() => removeSkier(index)}
                        aria-label={`Remove skier ${index + 1}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                  {fieldErrors[index] && (
                    <span className="field-error" id={`skier-error-${index}`}>
                      {fieldErrors[index]}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          {skiers.length < 10 && (
            <button
              type="button"
              className="add-skier-button"
              onClick={() => setSkiers((current) => [...current, ""])}
            >
              <Plus size={16} />
              Add another skier
              <span>{skiers.length}/10</span>
            </button>
          )}

          <div className="setup-divider" />
          <div className="date-section">
            <div className="section-heading">
              <div>
                <span className="field-label">Race window</span>
              </div>
              <CalendarDays size={20} aria-hidden="true" />
            </div>
            <div className="date-presets" aria-label="Quick date ranges">
              {[
                ["month", "Last 30 days"],
                ["year", "This year"],
                ["all", "All time"],
              ].map(([value, label]) => (
                <button
                  type="button"
                  className={activePreset === value ? "is-active" : ""}
                  key={value}
                  onClick={() => applyPreset(value as "month" | "year" | "all")}
                >
                  {activePreset === value && <Check size={13} />}
                  {label}
                </button>
              ))}
            </div>
            <div className="date-inputs">
              <label>
                <span>From</span>
                <input
                  type="date"
                  value={from}
                  min="2008-01-01"
                  max={today}
                  onChange={(event) => {
                    setFrom(event.target.value);
                    setActivePreset(null);
                  }}
                />
              </label>
              <span className="date-arrow" aria-hidden="true">
                <ArrowRight size={18} />
              </span>
              <label>
                <span>To</span>
                <input
                  type="date"
                  value={to}
                  min={from}
                  max={today}
                  onChange={(event) => {
                    setTo(event.target.value);
                    setActivePreset(null);
                  }}
                />
              </label>
            </div>
          </div>

          {formError && (
            <div className="form-message form-message--error" role="alert">
              {formError}
            </div>
          )}

          <button
            type="submit"
            className="primary-button primary-button--wide"
            disabled={startDisabled}
          >
            {loading === "live" ? (
              <>
                <LoaderCircle className="spin" size={19} />
                Loading contributions
              </>
            ) : (
              <>
                <Flag size={19} fill="currentColor" />
                Start the race
                <ArrowRight className="button-arrow" size={18} />
              </>
            )}
          </button>
          <button
            type="button"
            className="demo-button"
            disabled={startDisabled}
            onClick={() => void startRace(true)}
          >
            {loading === "demo" ? <LoaderCircle className="spin" size={16} /> : <Sparkles size={16} />}
            Try a demo race
          </button>
          <p className="setup-footnote">
            Public profiles only. Private contributions count when you make them visible on GitHub.
          </p>
        </form>
      </section>

      {showFaq && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setShowFaq(false)}>
          <section
            ref={faqRef}
            className="info-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="faq-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={() => setShowFaq(false)}
              aria-label="Close how it works"
            >
              ×
            </button>
            <div className="eyebrow">A 30-second replay</div>
            <h2 id="faq-title">Every green square becomes a little boost.</h2>
            <div className="faq-list">
              <div><strong>01</strong><span>GitHub contributions are collected day by day.</span></div>
              <div><strong>02</strong><span>Everyone glides. Each contribution gives that skier a push.</span></div>
              <div><strong>03</strong><span>Busy days get more time on the slope. The highest total wins.</span></div>
              <div><strong>04</strong><span>Share the finish as a video, social card, or replay.</span></div>
            </div>
            <p className="faq-note">
              Commits, pull requests, issues, reviews, and other public profile
              contributions are included. Private activity counts only if GitHub
              shows it on the profile.
            </p>
          </section>
        </div>
      )}
    </main>
  );
}
