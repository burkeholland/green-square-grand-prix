import type { VercelRequest, VercelResponse } from "@vercel/node";
import { parseRaceQuery } from "../server/contributions.ts";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export default function handler(
  request: VercelRequest,
  response: VercelResponse,
): void {
  const protocol = request.headers["x-forwarded-proto"] ?? "https";
  const host = request.headers["x-forwarded-host"] ?? request.headers.host;
  const origin = `${protocol}://${host}`;
  const url = `${origin}${request.url ?? "/api/share"}`;
  let replayUrl = `${origin}/`;
  let cardUrl = `${origin}/og-default.png`;
  let title = "Green Square Grand Prix";
  try {
    const query = parseRaceQuery(url);
    const queryString = new URL(url).search;
    replayUrl = `${origin}/race${queryString}`;
    cardUrl = `${origin}/api/card${queryString}`;
    title =
      query.users.length === 1
        ? `${query.users[0]} entered the Grand Prix`
        : `${query.users[0]} and ${query.users.length - 1} more entered the Grand Prix`;
  } catch {
    // A crawler on the home page or a stale replay still gets a useful preview.
  }
  const safeTitle = escapeHtml(title);
  const safeReplay = escapeHtml(replayUrl);
  const safeCard = escapeHtml(cardUrl);
  response.setHeader("Content-Type", "text/html; charset=utf-8");
  response.setHeader("Cache-Control", "public, max-age=300, s-maxage=3600");
  response.status(200).send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${safeTitle} · Green Square Grand Prix</title>
    <meta name="description" content="Turn GitHub contributions into a friendly 30-second race." />
    <link rel="canonical" href="${safeReplay}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Green Square Grand Prix" />
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="Watch the trains race to the North Pole, see the podium, and challenge the field." />
    <meta property="og:url" content="${safeReplay}" />
    <meta property="og:image" content="${safeCard}" />
    <meta property="og:image:secure_url" content="${safeCard}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:image" content="${safeCard}" />
  </head>
  <body>
    <h1>${safeTitle}</h1>
    <p><a href="${safeReplay}">Watch this Green Square Grand Prix replay.</a></p>
  </body>
</html>`);
}
