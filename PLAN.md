# Green Square Grand Prix: Plan

## The pitch
2 to 10 players enter GitHub usernames and pick any date range. Each player becomes a pixel runner. The game replays the year day by day, and each day's contributions move that runner forward. The runner with the most contributions crosses the finish line first. At the end, every player gets a shareable social card.

## Player flow
1. **Lobby:** Players add usernames and see their avatars appear. Then they choose any date range, such as this year, the last 30 days, or 2015 to today.
2. **Countdown:** 3, 2, 1, GO.
3. **Race (about 30 seconds):** A month ticker scrolls along the top. Runners speed up on busy days and sit still on days with no contributions. A live leaderboard sits on the side.
4. **Finish:** A podium, confetti, and the final totals.
5. **Share:** A social card shows the winner, the placements, and each player's mini contribution graph. Players can download a PNG, copy a link, or share to X, LinkedIn, or Bluesky.

## Fun details
- **Callouts:** Short messages for "Biggest day: 142 on Mar 4," "Longest streak," and "Lead change!"
- **Boost flames:** Days in a player's top 5% light up their runner.
- **Replay link:** `/race?u=alice,bob,carol&from=2026-01-01&to=2026-12-31` replays the same race for anyone who opens it.

## Tech stack
| Piece | Choice |
|---|---|
| Frontend | Vite + React + TypeScript |
| Race animation | HTML Canvas with `requestAnimationFrame` |
| Data | A serverless function that calls the GitHub GraphQL API `contributionsCollection` with a server-side token. Ranges longer than 1 year are split into 1-year requests, because GitHub limits each query to 1 year. |
| Social card | `@vercel/og` (Satori) renders the PNG at `/api/card?u=...&from=...&to=...` |
| Hosting | Vercel |
| Caching | Cache each user and date range for 1 hour, so the API rate limit isn't a problem |

## Data shape
```ts
type Player = {
  login: string;
  avatarUrl: string;
  total: number;
  days: { date: string; count: number }[];
};
```
Each runner's position is its running total divided by the leader's final total, multiplied by the track length.

## Social card (1200×630)
- Headline: "🏁 alice won Green Square Grand Prix (Jan 1 to Dec 3, 2026)"
- Podium with avatars and totals
- A small contribution heatmap for each player
- Footer: the site URL and "Race your friends"
- Page meta tags point to the card, so shared links show a preview automatically.

## Edge cases
- Unknown usernames: show an inline error in the lobby.
- Private contributions: these count only if the user has turned them on in their GitHub profile. Say this in the FAQ.
- Ties: the player who reached the tied total first wins.
- One player: run solo mode against a ghost of the player's previous period of the same length.

## Milestones
1. **Data:** The API route returns daily counts for a list of usernames. (½ day)
2. **Race MVP:** Canvas runners, the ticker, and the finish screen. (1 day)
3. **Social card:** The OG image route, the share buttons, and the replay URL. (½ day)
4. **Polish:** Sound, callouts, mobile layout, and caching. (1 day)
5. **Ship:** Deploy to Vercel and test with real usernames. (½ day)

## Open questions
- Should this use a new repo, such as `burkeholland/green-square-grand-prix`?


