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
import { SceneryCanvas } from "../components/SceneryCanvas";
import {
  fetchRaceData,
  RaceRequestError,
  raceQueryString,
} from "../lib/apiClient";
import { primeRaceAudio } from "../lib/raceAudio";
import { addDays, parseIsoDate, todayIso } from "../lib/raceMath";
import type { RaceQuery } from "../types";

const suggestedDrivers = ["burkeholland", "octocat", "sindresorhus", "torvalds"];

function dateLabel(value: string): string {
  try {
    return new Intl.DateTimeFormat("en", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    }).format(parseIsoDate(value));
  } catch {
    return "Choose a date";
  }
}

export function LobbyPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const raceSetup = (
    location.state as { raceSetup?: RaceQuery } | null
  )?.raceSetup;
  const abortRef = useRef<AbortController | null>(null);
  const today = todayIso();
  const [drivers, setDrivers] = useState<string[]>(
    raceSetup?.users ?? suggestedDrivers,
  );
  const [from, setFrom] = useState(
    raceSetup?.from ?? `${new Date().getUTCFullYear()}-01-01`,
  );
  const [to, setTo] = useState(raceSetup?.to ?? today);
  const [activePreset, setActivePreset] = useState<
    "month" | "year" | "all" | null
  >(raceSetup ? null : "year");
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

  const updateDriver = (index: number, value: string) => {
    setDrivers((current) =>
      current.map((driver, driverIndex) => (driverIndex === index ? value : driver)),
    );
    setFieldErrors((current) => ({ ...current, [index]: "" }));
    setFormError(null);
  };

  const removeDriver = (index: number) => {
    setDrivers((current) => current.filter((_, driverIndex) => driverIndex !== index));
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
    const cleanDrivers = drivers.map((driver) => driver.trim()).filter(Boolean);
    const errors: Record<number, string> = {};
    drivers.forEach((driver, index) => {
      if (!driver.trim()) errors[index] = "Enter a GitHub username.";
    });
    const normalized = cleanDrivers.map((driver) => driver.toLowerCase());
    const duplicate = normalized.find((driver, index) => normalized.indexOf(driver) !== index);
    if (duplicate) {
      drivers.forEach((driver, index) => {
        if (driver.trim().toLowerCase() === duplicate) errors[index] = "Each driver must be unique.";
      });
    }
    if (cleanDrivers.length < 1 || cleanDrivers.length > 10) {
      setFormError("Add between 1 and 10 GitHub drivers.");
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
      cleanDrivers.length < 1 ||
      cleanDrivers.length > 10
    ) {
      setFieldErrors(errors);
      if (dateError) setFormError(dateError);
      return;
    }

    const query: RaceQuery = {
      users: cleanDrivers,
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
            drivers
              .map((driver, index) => [
                index,
                invalid.includes(driver.trim().toLowerCase())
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
        <button
          type="button"
          className="icon-text-button"
          onClick={() => setShowFaq(true)}
        >
          <CircleHelp size={18} />
          How it works
        </button>
      </header>

      <section className="lobby-content" aria-labelledby="lobby-title">
        <div className="lobby-intro">
          <div className="eyebrow eyebrow--light">
            <Flag size={14} fill="currentColor" />
            A friendly race
          </div>
          <h1 id="lobby-title">
            Your green squares.
            <span>Now with horsepower.</span>
          </h1>
          <p>
            Turn GitHub contributions into a tiny, dramatic grand prix.
            Pick the drivers. We’ll draw the track.
          </p>
          <div className="lobby-facts" aria-label="Race details">
            <span>
              <strong>1–10</strong> drivers
            </span>
            <span>
              <strong>30 sec</strong> race
            </span>
            <span>
              <strong>Shareable</strong> finish
            </span>
          </div>
        </div>

        <form
          className="race-setup-card"
          onSubmit={(event) => {
            event.preventDefault();
            void startRace(false);
          }}
          noValidate
        >
          <div className="card-kicker">
            <span>Race setup</span>
            <span className="world-chip">
              <Sparkles size={13} />
              Alpine Winter
            </span>
          </div>
          <h2>Who’s on the grid?</h2>
          <p className="card-description">One GitHub username per driver.</p>

          <div className="driver-grid">
            {drivers.map((driver, index) => {
              const invalid = invalidLogins.includes(driver.toLowerCase());
              return (
                <div className="driver-row-wrap" key={index}>
                  <div
                    className={`driver-row ${
                      fieldErrors[index] || invalid ? "driver-row--error" : ""
                    }`}
                  >
                    <span className="driver-number">{index + 1}</span>
                    <img
                      className="driver-avatar"
                      src={`https://github.com/${encodeURIComponent(driver || "octocat")}.png?size=96`}
                      alt=""
                      loading="lazy"
                      onError={(event) => {
                        event.currentTarget.src =
                          "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'%3E%3Crect width='96' height='96' rx='48' fill='%23d9e3d8'/%3E%3Ccircle cx='48' cy='39' r='16' fill='%236d8b72'/%3E%3Cpath d='M20 90c4-25 52-25 56 0' fill='%236d8b72'/%3E%3C/svg%3E";
                      }}
                    />
                    <label className="sr-only" htmlFor={`driver-${index}`}>
                      Driver {index + 1} GitHub username
                    </label>
                    <input
                      id={`driver-${index}`}
                      value={driver}
                      placeholder="github-username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      onChange={(event) => updateDriver(index, event.target.value)}
                      aria-invalid={Boolean(fieldErrors[index] || invalid)}
                      aria-describedby={
                        fieldErrors[index] ? `driver-error-${index}` : undefined
                      }
                    />
                    {drivers.length > 1 && (
                      <button
                        type="button"
                        className="remove-driver"
                        onClick={() => removeDriver(index)}
                        aria-label={`Remove driver ${index + 1}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                  {fieldErrors[index] && (
                    <span className="field-error" id={`driver-error-${index}`}>
                      {fieldErrors[index]}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          {drivers.length < 10 && (
            <button
              type="button"
              className="add-driver-button"
              onClick={() => setDrivers((current) => [...current, ""])}
            >
              <Plus size={16} />
              Add another driver
              <span>{drivers.length}/10</span>
            </button>
          )}

          <div className="setup-divider" />
          <div className="date-section">
            <div className="section-heading">
              <div>
                <span className="field-label">Race window</span>
                <span className="date-summary">{dateLabel(from)} → {dateLabel(to)}</span>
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

      <footer className="lobby-footer">
        <span>Built for friendly competition, not serious business.</span>
        <span>Alpine Winter · World 01</span>
      </footer>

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
              <div><strong>02</strong><span>Each contribution moves that player’s toy car.</span></div>
              <div><strong>03</strong><span>Cars stay on screen, while the live leader sets the pace.</span></div>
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
