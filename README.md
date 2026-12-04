# Green Square Grand Prix

A browser-first social race for GitHub contributions. Add 1–10 public profiles,
pick any date range, and watch every green square move a toy car through an
Alpine circuit. The finish can be replayed or exported as a social card and a
vertical or square video.

The grid, course, and podium share one Alpine Winter setting. The replay skips
empty days and gives busy days more time. Contributions power each car along a
fixed course; a rival scoring can pass you, but can never push you backward.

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
