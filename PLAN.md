# Green Square Grand Prix: Plan

## The pitch
Up to 10 players enter GitHub usernames and pick any date range. Each becomes a woodland skier with a numbered bib. Everyone glides downhill; GitHub contributions decide who pulls ahead. The player with the most contributions wins. At the end, each player can get a shareable **video** and a **social card**.

## Look and feel
- The look is calm, cozy and storybook-like, inspired by Fledgling (`burkeholland/fledglingv3`). It uses a soft palette, cream serif type and gentle UI.
- The game is **2D, drawn in code** on an HTML Canvas, with flat layered shapes and no painted art. `mocks/03-race-alpine-flat-small-track.png` shows how realistic that is.
- The launch world is **Alpine Winter**: a moving paper stage with three raised mountain silhouettes, folded snowcaps, pines and a chalet. Ambient motion begins in the lobby and continues through the countdown and podium; a scenery control and the system reduced-motion setting allow a still set.
- Later worlds could include Seaside Circuit, Classic Speedway, Downtown at Dusk and Desert Rally. See `mocks/world-*.png`.

## Race screen
- A diagonal snowfield fills the screen. Skiers carve paired tracks, tuck into turns, and throw a little powder off their edges.
- Each skier has a label showing rank, GitHub username and **live contribution total**.
- **Speed feel:** The camera follows the pack. Like sliding strips of paper, the distant peaks move fastest and the near bank slowest. Reduced motion keeps the scenery still.
- **Everyone stays on screen:** Gravity moves everyone; contributions open gaps. Busy days receive more replay time. No one reverses, and the winner reaches the stripe at the end. The camera follows the field through the runout.
- The header shows a small title, the current month in large type and a thin progress bar.
- A race lasts about 30 seconds, no matter how long the date range is.
- There is no shared contribution graph. Each player's numbers stay with their skier.

## Player flow
1. **Lobby:** Players enter up to 10 GitHub usernames and see their avatars appear. Then they pick any date range, with quick choices for the last 30 days, this year or all time. (`mocks/01-lobby.png`)
2. **Countdown, then race:** The race lasts about 30 seconds and shows "Lead change!" callouts.
3. **Finish:** The top 3 skiers appear on a podium, and places 4 to 10 are listed with their totals. Players can tap "Share video" or "Race again."
4. **Share:** The video, the social card and a replay link.

## Share video
- The video is rendered **in the browser**, with no server. The race is drawn to a canvas off screen, faster than real time. The frames are encoded with WebCodecs and packaged as an MP4 with `mp4-muxer`.
- If WebCodecs isn't available, the browser falls back to `MediaRecorder` and creates a WebM file.
- Players can choose **vertical 1080×1920** for TikTok, Reels and Shorts, or **square 1080×1080** for X and LinkedIn.
- The video runs about 15 to 20 seconds: an intro, a sped-up race, the podium and an end card with the site URL.
- Text should appear with simple cuts or scale-ins. It should not fade or rise into place.

## Social card (1200×630)
- Small caps show "A FRIENDLY RACE · <date range>," with "<winner> wins" in large serif type.
- The top 3 skiers appear on a podium with their usernames and totals, and the site URL is in the corner.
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
- A skier with zero contributions still glides and shows 0. If everyone has zero contributions, offer to change the date range instead of awarding a winner.

## Milestones
1. **Data:** An API route for 1 to 10 users and any date range. (½ day)
2. **Race:** The Alpine downhill scene, skiers, labels, sizing for the whole field, and speed effects. (1½ days)
3. **Finish and social card:** The podium, the OG card and the replay link. (½ day)
4. **Share video:** Rendering MP4 in the browser in both formats. (1 day)
5. **Polish:** Sound, mobile layout and caching, then deploy. (1 day)

## Mocks
See `mocks/` for the original layout studies; the downhill ski direction supersedes the vehicles in those images. The build draws every label from the race data.
