# English Learning Helper for Korean

Static site (no build tools, no dependencies): `index.html` loads `data/` with fetch. Deployed on Vercel from `main` automatically on every push.
Live: https://english-learning-helper-for-korean.vercel.app

## Data workflow
- Source of truth is `source/*.json`. Format and quality rules: `source/PLAN.md`. Never hand-edit `data/`.
- New file names: `source/{category}-{level}-{tag}-{NNN}.json`, 50 entries each. The category prefix (chunk, idiom, phrasal, slang, screen, work, word) feeds the build stats.
- Check one file without touching `data/`: `node scripts/build.mjs --check source/<file>.json`
- After changing `source/`, run `node scripts/build.mjs` and commit both `source/` and `data/`. The site only sees `data/`, so a push without a rebuilt `data/` changes nothing live.
- The build fails on any format error and leaves `data/` alone; duplicates (normalized expression) are dropped with a report.

## Current priorities
- About 7,300 of the 30,000 target entries exist, heavily skewed to beginner. Fill intermediate and advanced first.
- The owner is on a Pro plan: don't spawn many parallel agents. Generate a few files per session and stop well before usage limits.

## Conventions
- Korean UI text, `word-break: keep-all`, dark theme, large type, mobile first (card scrolls inside itself, button stays below it).
- Example sentences are original. Never quote real movie/TV lines or lyrics.
- Filters (type/situation groups) and favorites live in `index.html`; new `type`/`context` values must map to a group there (`TYPES`, `CONTEXTS`, `CONTEXT_ALIAS`). Favorites and filter choices are kept only in the browser's localStorage.
- Local preview: `python3 -m http.server 5173` (opening index.html as a file won't load data).
