# Green Square Grand Prix: Plan

## The pitch
Up to 10 players enter GitHub usernames and pick any date range. Each player becomes a small toy race car. The game replays the date range day by day, and each day's contributions move that player's car forward. Contributions include commits, pull requests, issues, reviews and discussions. The player with the most contributions wins. At the end, each player can get a shareable **video** and a **social card**.

![Race](mocks/02-race-alpine-winter.png)

## Look and feel
- The look is calm, cozy and storybook-like, inspired by Fledgling (`burkeholland/fledglingv3`). It uses a soft palette, cream serif type and gentle UI.
- The game is **2D, drawn in code** on an HTML Canvas, with flat layered shapes and no painted art. `mocks/03-race-alpine-flat-small-track.png` shows how realistic that is.
- The launch world is **Alpine Winter**: flat layered mountains, triangle pines, a chalet and falling snow.
- Later worlds could include Seaside Circuit, Classic Speedway, Downtown at Dusk and Desert Rally. See `mocks/world-*.png`.

## Race screen
- The track fills about 80% of the screen. The scenery is a thin strip at the top, with a fence at the bottom.
- There are 10 straight horizontal lanes, one car per lane, and the cars are large.
- Each car has a label showing its rank, GitHub username and **live contribution total**.
- **Speed feel:** Motion streaks, snow spraying from the tires and pine layers scrolling at different speeds (parallax).
- **Everyone stays on screen:** Cars leave the grid and travel toward a fixed checkered line. The winning **final** contribution total sets the course scale. Busy days receive more replay time; cars coast on earned momentum between boosts. No one reverses, and the winner reaches the stripe at the end.
- The header shows a small title, the current month in large type and a thin progress bar.
- A race lasts about 30 seconds, no matter how long the date range is.
- There is no shared contribution graph. Each player's numbers stay with their own car.

## Player flow
1. **Lobby:** Players enter up to 10 GitHub usernames and see their avatars appear. Then they pick any date range, with quick choices for the last 30 days, this year or all time. (`mocks/01-lobby.png`)
2. **Countdown, then race:** The race lasts about 30 seconds and shows "Lead change!" callouts.
3. **Finish:** The top 3 cars appear on a podium, and places 4 to 10 are listed with their totals. Players can tap "Share video" or "Race again." (`mocks/04-finish.png`)
4. **Share:** The video, the social card and a replay link.

## Share video
- The video is rendered **in the browser**, with no server. The race is drawn to a canvas off screen, faster than real time. The frames are encoded with WebCodecs and packaged as an MP4 with `mp4-muxer`.
- If WebCodecs isn't available, the browser falls back to `MediaRecorder` and creates a WebM file.
- Players can choose **vertical 1080×1920** for TikTok, Reels and Shorts, or **square 1080×1080** for X and LinkedIn.
- The video runs about 15 to 20 seconds: an intro, a sped-up race, the podium and an end card with the site URL.
- Text should appear with simple cuts or scale-ins. It should not fade or rise into place.

## Social card (1200×630)
- Small caps show "A FRIENDLY RACE · <date range>," with "<winner> wins" in large serif type.
- The top 3 cars sit on a podium with their usernames and totals, and the site URL is in the corner. (`mocks/05-social-card.png`)
- The card is rendered with `@vercel/og` at `/api/card?u=...&from=...&to=...`. The page meta tags point to it, so shared links show a preview.

## Replay link
`/race?u=alice,bob&from=2026-01-01&to=2026-12-31&world=alpine` replays the same race.

## Tech stack
| Piece | Choice |
|---|---|
| Frontend | Vite, React and TypeScript |
| Race | HTML Canvas with `requestAnimationFrame` |
| Data | A serverless function that queries GitHub GraphQL `contributionsCollection` using a server-side token. Ranges longer than 1 year are split into 1-year requests. |
| Video | WebCodecs with `mp4-muxer`, falling back to MediaRecorder |
| Social card | `@vercel/og` |
| Hosting | Vercel |
| Caching | Results are cached by user and date range for 1 hour. |

## Data shape
```ts
type Player = { login: string; avatarUrl: string; total: number; days: { date: string; count: number }[] };
```

## Edge cases
- If a username doesn't exist, the lobby shows an error next to it.
- Private contributions count only if the user has made them visible on their profile. The FAQ will say so.
- If two players tie, the one who reached the total first wins.
- If someone has 0 contributions, their car stays at the start, stays visible and shows 0.

## Milestones
1. **Data:** An API route for 1 to 10 users and any date range. (½ day)
2. **Race:** The Alpine Winter scene, cars, labels, scaling that keeps every car on screen, and speed effects. (1½ days)
3. **Finish and social card:** The podium, the OG card and the replay link. (½ day)
4. **Share video:** Rendering MP4 in the browser in both formats. (1 day)
5. **Polish:** Sound, mobile layout and caching, then deploy. (1 day)

## Mocks
See `mocks/`. AI-generated mocks sometimes garble labels and ranks. The real build draws every label from the race data.
