# Green Square Grand Prix

A browser-first social race for GitHub contributions. Add 1–10 public profiles,
pick any date range, and watch a set of paper steam trains race through a
Christmas night to the North Pole. The finish can be replayed or exported as a
social card and a vertical or square video.

Each train rides a track built from its player's contribution graph. Every day
is already a rail tie in that day's shade of green before the race starts, and
busier days puff bigger clouds of steam. Animal engineers in Santa hats drive. Use **Pause scenery** to hold the
set still; reduced-motion preferences start it paused. Every train keeps rolling,
even on quiet days. Contributions decide who pulls ahead; a pass never sends a
train backward. Empty dates are skipped and busy days get more time on screen.

## Run locally

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Set `GITHUB_TOKEN` in `.env.local` to use live profile data. A fine-grained token
with public read access is enough. Leave it unset and choose **Try a demo race**
for a fully local, deterministic sample race.

## Quality checks

```bash
npm run test
npm run build
npm run e2e
npm run check
```

End-to-end tests cover the lobby, a real 30-second race, podium and replay,
social cards, mobile layout, and both WebCodecs/MP4 video formats with the
MediaRecorder/WebM fallback.

## Production

Deploy to Vercel and set `GITHUB_TOKEN` for Production, Preview, and Development.
`vercel.json` keeps the app on one origin, serves `/api/contributions` and
`/api/card`, and gives link-preview bots a replay-specific Open Graph page.

The contribution API:

- accepts 1–10 GitHub usernames;
- splits ranges longer than one year into supported GitHub GraphQL windows;
- includes only contributions visible in each public profile;
- resolves ties by the date the player first reached the final total;
- caches completed results for one hour with stale revalidation.

Video rendering stays in the browser. It uses WebCodecs plus `mp4-muxer` when
H.264 encoding is available and falls back to MediaRecorder/WebM.

The card renderer embeds Fraunces under the SIL Open Font License; the license
is included at `server/fonts/LICENSE-Fraunces.txt`.
