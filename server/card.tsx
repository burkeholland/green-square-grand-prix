import { ImageResponse } from "@vercel/og";
import type { CSSProperties } from "react";
import type { Player, RaceData, RaceQuery } from "../src/types";
import { formatCompactRange, formatNumber, stableRankPlayers } from "../src/lib/raceMath.ts";
import {
  loadRaceData,
  parseRaceQuery,
  RaceApiError,
} from "./contributions.ts";
import { frauncesFontData } from "./fonts/fraunces.ts";

function Mountain({
  left,
  top,
  width,
  color,
  snow,
}: {
  left: number;
  top: number;
  width: number;
  color: string;
  snow: string;
}) {
  return (
    <svg
      width={width}
      height={310}
      viewBox={`0 0 ${width} 310`}
      style={{
        position: "absolute",
        left,
        top,
      }}
    >
      <polygon
        points={`${width / 2},0 ${width},310 0,310`}
        fill={color}
      />
      <polygon
        points={`${width / 2},0 ${width * 0.69},118 ${width * 0.59},88 ${width * 0.51},111 ${width * 0.39},86 ${width * 0.31},118`}
        fill={snow}
      />
    </svg>
  );
}

function MiniCar({ player, place }: { player: Player; place: number }) {
  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        width: 130,
        height: 74,
        alignItems: "flex-end",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 8,
          bottom: 8,
          width: 114,
          height: 34,
          borderRadius: 18,
          backgroundColor: player.color,
          boxShadow: "0 8px 12px rgba(38,54,34,0.16)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 34,
          top: 8,
          width: 59,
          height: 35,
          borderRadius: "20px 20px 8px 8px",
          backgroundColor: player.color,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 48,
          top: 12,
          width: 31,
          height: 22,
          borderRadius: 12,
          backgroundColor: "#2d4c4d",
        }}
      />
      {[18, 92].map((left) => (
        <div
          key={left}
          style={{
            position: "absolute",
            left,
            bottom: 0,
            display: "flex",
            width: 32,
            height: 32,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 16,
            backgroundColor: "#2d3435",
            border: "7px solid #ebe2cf",
          }}
        />
      ))}
      <div
        style={{
          position: "absolute",
          right: 27,
          bottom: 17,
          display: "flex",
          width: 30,
          height: 30,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 15,
          backgroundColor: "#fff8e8",
          color: player.color,
          fontFamily: "system-ui",
          fontSize: 17,
          fontWeight: 900,
        }}
      >
        {place}
      </div>
    </div>
  );
}

function PodiumPlayer({
  player,
  place,
  left,
  bottom,
  height,
}: {
  player: Player;
  place: number;
  left: number;
  bottom: number;
  height: number;
}) {
  return (
    <div
      style={{
        position: "absolute",
        left,
        bottom,
        display: "flex",
        width: 260,
        height,
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-end",
      }}
    >
      <div style={{ display: "flex", transform: "scale(1.23)" }}>
        <MiniCar player={player} place={place} />
      </div>
      <div
        style={{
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
        }}
      >
        <span
          style={{
            color: "#365143",
            fontFamily: "system-ui",
            fontSize: 16,
            fontWeight: 800,
          }}
        >
          @{player.login}
        </span>
        <span
          style={{
            marginTop: 1,
            color: "#6d755d",
            fontFamily: "Fraunces",
            fontSize: 20,
            fontWeight: 700,
          }}
        >
          {formatNumber(player.total)}
        </span>
      </div>
      <div
        style={{
          display: "flex",
          width: 250,
          height: place === 1 ? 138 : place === 2 ? 104 : 78,
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          borderTop: "7px solid #bda16a",
          borderRadius: "4px 4px 12px 12px",
          backgroundColor: place === 1 ? "#9e7844" : "#7d6547",
          color: "#fff5df",
        }}
      >
        <span
          style={{
            fontFamily: "Fraunces",
            fontSize: 48,
            fontWeight: 700,
            lineHeight: 1,
          }}
        >
          {place}
        </span>
      </div>
    </div>
  );
}

function Card({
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
    backgroundColor: "#e3aa7e",
    fontFamily: "system-ui",
  };

  return (
    <div style={bodyStyle}>
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          display: "flex",
          width: 1200,
          height: 630,
          background: "linear-gradient(180deg, #de9e78 0%, #f0cf94 52%, #9fb675 53%, #557c4a 100%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 108,
          left: 0,
          display: "flex",
          width: 1200,
          height: 2,
          backgroundColor: "rgba(255,255,255,.12)",
        }}
      />
      <Mountain left={-120} top={194} width={430} color="#927e68" snow="#f7ecda" />
      <Mountain left={140} top={159} width={470} color="#a57d66" snow="#fff3df" />
      <Mountain left={490} top={195} width={370} color="#8e776b" snow="#f8ecd8" />
      <Mountain left={795} top={174} width={445} color="#ad8069" snow="#fff2dd" />
      <div
        style={{
          position: "absolute",
          left: -80,
          bottom: -180,
          display: "flex",
          width: 660,
          height: 400,
          borderRadius: "50%",
          backgroundColor: "#638548",
        }}
      />
      <div
        style={{
          position: "absolute",
          right: -90,
          bottom: -220,
          display: "flex",
          width: 700,
          height: 430,
          borderRadius: "50%",
          backgroundColor: "#416f44",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          display: "flex",
          width: 1200,
          flexDirection: "column",
          alignItems: "center",
          paddingTop: 38,
        }}
      >
        <div
          style={{
            display: "flex",
            color: "#fff6e7",
            fontFamily: "system-ui",
            fontSize: 17,
            fontWeight: 800,
            letterSpacing: 6,
            textTransform: "uppercase",
          }}
        >
          A FRIENDLY RACE · {formatCompactRange(from, to).toUpperCase()}
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 8,
            color: "#fff9ec",
            fontFamily: "Fraunces",
            fontSize: winner.login.length > 18 ? 72 : 91,
            fontWeight: 700,
            letterSpacing: -4,
            lineHeight: 1.05,
          }}
        >
          {`${winner.login} wins.`}
        </div>
      </div>
      {second && (
        <PodiumPlayer
          player={second}
          place={2}
          left={190}
          bottom={podiumBase}
          height={305}
        />
      )}
      <PodiumPlayer
        player={winner}
        place={1}
        left={470}
        bottom={podiumBase}
        height={343}
      />
      {third && (
        <PodiumPlayer
          player={third}
          place={3}
          left={750}
          bottom={podiumBase}
          height={280}
        />
      )}
      <div
        style={{
          position: "absolute",
          right: 37,
          bottom: 24,
          display: "flex",
          color: "rgba(255,250,237,.88)",
          fontFamily: "Fraunces",
          fontSize: 18,
          fontWeight: 700,
        }}
      >
        {siteUrl.replace(/^https?:\/\//, "")}
      </div>
    </div>
  );
}

export async function handleCardRequest(
  request: Request,
): Promise<Response> {
  try {
    const query = parseRaceQuery(request.url);
    const data = await loadCardRace(request, query);
    const response = new ImageResponse(
      <Card
        players={data.players}
        from={data.from}
        to={data.to}
        siteUrl={new URL(request.url).host}
      />,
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
