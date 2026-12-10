import { ImageResponse } from "@vercel/og";
import { createElement as h, type CSSProperties, type ReactNode } from "react";
import type { Player, RaceData, RaceQuery } from "../src/types";
import { formatCompactRange, formatNumber, stableRankPlayers } from "../src/lib/raceMath.ts";
import {
  loadRaceData,
  parseRaceQuery,
  RaceApiError,
} from "./contributions.ts";
import { frauncesFontData } from "./fonts/fraunces.ts";
import { trainBody, trainEngineer } from "../src/lib/trainArt.ts";
import { paperRanges } from "../src/lib/alpineArt.ts";

// Plain createElement instead of JSX: Vercel's Node functions don't compile .tsx imports.
const div = (style: CSSProperties, ...children: ReactNode[]) => h("div", { style }, ...children);
const span = (style: CSSProperties, ...children: ReactNode[]) => h("span", { style }, ...children);

function miniTrain(player: Player, bib: number) {
  return div(
    { display: "flex", alignItems: "flex-end", width: 190, height: 104 },
    h(
      "svg",
      { width: "190", height: "100", viewBox: "-108 -88 190 100" },
      h("path", { d: "M-108 4H82V7H-108Z", fill: "#5b6478" }),
      ...[...trainBody, ...trainEngineer(bib)].map(([fill, path], index) =>
        h("path", { key: index, d: path, fill: fill === "paint" ? player.color : fill }),
      ),
    ),
  );
}

function podiumPlayer({
  player,
  bib,
  place,
  left,
  bottom,
  height,
}: {
  player: Player;
  bib: number;
  place: number;
  left: number;
  bottom: number;
  height: number;
}) {
  return div(
    {
      position: "absolute",
      left,
      bottom,
      display: "flex",
      width: 260,
      height,
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "flex-end",
    },
    div({ display: "flex", transform: "scale(1.15)" }, miniTrain(player, bib)),
    div(
      {
        position: "relative",
        display: "flex",
        width: 226,
        height: 56,
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: -2,
        borderRadius: 10,
        backgroundColor: "#fff8e8",
        boxShadow: "0 7px 18px rgba(53,58,38,0.13)",
      },
      span(
        { color: "#365143", fontFamily: "system-ui", fontSize: 16, fontWeight: 800 },
        `@${player.login}`,
      ),
      span(
        { marginTop: 1, color: "#6d755d", fontFamily: "Fraunces", fontSize: 20, fontWeight: 700 },
        formatNumber(player.total),
      ),
    ),
    div(
      {
        display: "flex",
        width: 250,
        height: place === 1 ? 138 : place === 2 ? 104 : 78,
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        borderTop: `7px solid ${place === 1 ? "#edbe68" : "#b7d1dc"}`,
        borderRadius: "4px 4px 12px 12px",
        backgroundColor: place === 1 ? "#335c68" : "#597b89",
        color: "#fff5df",
      },
      span({ fontFamily: "Fraunces", fontSize: 48, fontWeight: 700, lineHeight: 1 }, String(place)),
    ),
  );
}

function card({
  players,
  from,
  to,
  siteUrl,
}: {
  players: Player[];
  from: string;
  to: string;
  siteUrl: string;
}) {
  const ranked = stableRankPlayers(players);
  const winner = ranked[0];
  const podiumBase = 38;
  const second = ranked[1];
  const third = ranked[2];
  const bodyStyle: CSSProperties = {
    position: "relative",
    display: "flex",
    width: 1200,
    height: 630,
    overflow: "hidden",
    color: "#fff9e9",
    backgroundColor: "#accbda",
    fontFamily: "system-ui",
  };

  return div(
    bodyStyle,
    div({
      position: "absolute",
      top: 0,
      left: 0,
      display: "flex",
      width: 1200,
      height: 630,
      background: "linear-gradient(180deg, #232a5c 0%, #4b4f8f 52%, #b7bde3 100%)",
    }),
    div({
      position: "absolute",
      top: 108,
      left: 0,
      display: "flex",
      width: 1200,
      height: 2,
      backgroundColor: "rgba(255,255,255,.12)",
    }),
    h(
      "svg",
      {
        width: "1200",
        height: "470",
        viewBox: "0 0 1200 190",
        preserveAspectRatio: "none",
        style: { position: "absolute", left: 0, bottom: 0 },
      },
      ...paperRanges.map(({ faces, offsetY, lift }) =>
        h(
          "g",
          { key: faces[0][1], transform: `translate(0 ${offsetY})` },
          h("path", { d: faces[0][1], transform: `translate(${15 * lift} ${3.5 * lift})`, fill: "#294556", opacity: "0.27" }),
          h("path", { d: faces[0][1], transform: `translate(${4 * lift} ${-0.75 * lift})`, fill: "#d9c7a6" }),
          ...faces.map(([fill, d]) => h("path", { key: d, fill, d })),
        ),
      ),
    ),
    div({
      position: "absolute",
      left: -80,
      bottom: -180,
      display: "flex",
      width: 660,
      height: 400,
      borderRadius: "50%",
      backgroundColor: "#c5dbe2",
    }),
    div({
      position: "absolute",
      right: -90,
      bottom: -220,
      display: "flex",
      width: 700,
      height: 430,
      borderRadius: "50%",
      backgroundColor: "#d7e7eb",
    }),
    div(
      {
        position: "absolute",
        left: 0,
        top: 0,
        display: "flex",
        width: 1200,
        flexDirection: "column",
        alignItems: "center",
        paddingTop: 38,
      },
      div(
        {
          display: "flex",
          color: "#d9dcf5",
          fontFamily: "system-ui",
          fontSize: 17,
          fontWeight: 800,
          letterSpacing: 6,
          textTransform: "uppercase",
        },
        `A FRIENDLY RACE · ${formatCompactRange(from, to).toUpperCase()}`,
      ),
      div(
        {
          display: "flex",
          marginTop: 8,
          color: "#fdfbf6",
          fontFamily: "Fraunces",
          fontSize: Math.min(91, Math.floor(1660 / (winner.login.length + 6))),
          fontWeight: 700,
          letterSpacing: -4,
          lineHeight: 1.05,
        },
        `${winner.login} wins.`,
      ),
    ),
    second &&
      podiumPlayer({
        player: second,
        bib: players.indexOf(second) + 1,
        place: 2,
        left: third ? 190 : 330,
        bottom: podiumBase,
        height: 305,
      }),
    podiumPlayer({
      player: winner,
      bib: players.indexOf(winner) + 1,
      place: 1,
      left: second && !third ? 610 : 470,
      bottom: podiumBase,
      height: 343,
    }),
    third &&
      podiumPlayer({
        player: third,
        bib: players.indexOf(third) + 1,
        place: 3,
        left: 750,
        bottom: podiumBase,
        height: 280,
      }),
    div(
      {
        position: "absolute",
        right: 28,
        bottom: 12,
        display: "flex",
        color: "#284d5d",
        fontFamily: "Fraunces",
        fontSize: 15,
        fontWeight: 700,
      },
      siteUrl.replace(/^https?:\/\//, ""),
    ),
  );
}
export async function handleCardRequest(
  request: Request,
): Promise<Response> {
  try {
    const query = parseRaceQuery(request.url);
    const data = await loadCardRace(request, query);
    if (!data.players.some((player) => player.total > 0)) {
      return Response.redirect(new URL("/og-default.png", request.url), 307);
    }
    const response = new ImageResponse(
      card({
        players: data.players,
        from: data.from,
        to: data.to,
        siteUrl: new URL(request.url).host,
      }),
      {
        width: 1200,
        height: 630,
        fonts: [
          {
            name: "Fraunces",
            data: frauncesFontData(),
            style: "normal",
            weight: 700,
          },
        ],
        headers: {
          "Cache-Control": query.demo
            ? "public, max-age=300"
            : "public, max-age=300, s-maxage=3600, stale-while-revalidate=300",
        },
      },
    );
    return response;
  } catch (error) {
    if (error instanceof RaceApiError) {
      if (["CARD_DATA_TIMEOUT", "CARD_DATA_UNAVAILABLE"].includes(error.code)) {
        return Response.redirect(new URL("/og-default.png", request.url), 307);
      }
      return new Response(
        JSON.stringify({ error: { code: error.code, message: error.message } }),
        {
          status: error.status,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        },
      );
    }
    console.error("Social card generation failed", error);
    return new Response("Social card could not be generated.", { status: 500 });
  }
}

async function loadCardRace(request: Request, query: RaceQuery): Promise<RaceData> {
  if (query.demo) return loadRaceData(query, undefined);
  const contributionUrl = new URL("/api/contributions", request.url);
  contributionUrl.search = new URL(request.url).search;
  let response: Response;
  try {
    response = await fetch(contributionUrl, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    if (
      error instanceof DOMException &&
      (error.name === "TimeoutError" || error.name === "AbortError")
    ) {
      throw new RaceApiError(
        "Race data took too long to prepare for the card.",
        504,
        "CARD_DATA_TIMEOUT",
      );
    }
    throw new RaceApiError(
      "Race data is temporarily unavailable for the card.",
      502,
      "CARD_DATA_UNAVAILABLE",
    );
  }
  const payload = (await response.json().catch(() => null)) as
    | RaceData
    | {
        error?: { code?: string; message?: string; invalidLogins?: string[] };
      }
    | null;
  if (!response.ok || !payload || !("players" in payload)) {
    const error =
      payload && "error" in payload
        ? payload.error
        : undefined;
    const code = error?.code ?? "CARD_DATA_ERROR";
    const unavailable =
      [401, 403, 429].includes(response.status) || response.status >= 500;
    throw new RaceApiError(
      error?.message ?? "Race data could not be loaded for the social card.",
      response.status,
      unavailable ? "CARD_DATA_UNAVAILABLE" : code,
      error?.invalidLogins ?? [],
    );
  }
  return payload;
}
