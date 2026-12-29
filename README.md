# Solo Leveling Habit Tracker

A Solo Leveling–themed habit tracker PWA. Turn daily and weekly habits into quests, earn XP and stat points, level up your hunter, unlock skills, clear gates and build a shadow army — all stored locally on your device.

**Live app:** https://zayblack.github.io/my-habit-tracker/

## Features

- **Quests** — daily and weekly habits with difficulty-based XP, streak bonuses, XP reversal on undo, edit/delete, and custom confirm dialogs.
- **Hunter** — XP curve with level-ups, E → S rank progression, allocatable stat points, and a level-up dialog.
- **Skills** — a zoomable/pannable, keyboard-operable skill tree with five branches, tier and prerequisite gating, and an inline detail panel (desktop) or dialog (mobile).
- **Gates** — daily, weekly, special and boss gates with tracked objectives, cooldowns, gate keys and claimable rewards.
- **Shadow Army** — extract shadows from 7-day streaks, rank them up, and release them.
- **Profile & Analytics** — completion heatmap calendar, stat breakdown, XP velocity and progress summaries.
- **Settings** — JSON export/import with validation, install-as-app flow, offline-ready service worker with an in-app update prompt, and a reset option.
- **PWA** — installable on mobile (Brave/Chrome) and desktop (Opera GX/Chrome/Edge), works offline via a Workbox precache, data persisted in IndexedDB, plus install shortcuts and a SPA fallback for deep links.
- **Accessible** — skip link, keyboard/trap-aware dialogs, visible focus rings, ARIA labels/progressbars/tabs, 44px touch targets, reduced-motion support and a persistent mobile bottom navigation bar.

## Tech stack

Vue 3 (`<script setup>`) · TypeScript · Vite · Pinia · Vue Router · Tailwind CSS v4 · `vite-plugin-pwa` (Workbox) · `idb` (IndexedDB) · Vitest.

## Development

Requires Node 20+.

```bash
npm install
npm run dev        # start the dev server (PWA enabled) on http://localhost:3000
npm run build      # type-check with vue-tsc and build to dist/
npm run preview    # serve the production build locally
npm test           # run the Vitest suite once
npm run test:watch # run tests in watch mode
```

The app is served from the `/my-habit-tracker/` base path, so the preview URL is `http://localhost:4173/my-habit-tracker/`.

## Testing

Unit tests live next to the code in `__tests__` folders (`src/utils/__tests__`, `src/stores/__tests__`) and cover:

- XP curve, rank thresholds, stat-point milestones and undo reversal (`utils/xp.ts`)
- date helpers, streaks, weekly streaks and DST transitions (`utils/dates.ts`)
- backup validation, sanitisation and error messages (`utils/backup.ts`)
- hunter, habits, skills, gates, shadows, notifications and animation stores

`vitest.config.ts` pins the timezone to `America/New_York` so the DST streak tests are deterministic.

## Deployment

Pushing to `main` triggers `.github/workflows/deploy.yml`, which runs the tests, builds the app, copies `dist/index.html` to `dist/404.html` for SPA deep links, and deploys to GitHub Pages.

```bash
git push https://<PAT>@github.com/zayblack/my-habit-tracker.git main
```

## Data & privacy

Everything is stored locally in your browser's IndexedDB; there is no backend. Use **Settings → Export / Import** to move or back up data as JSON (imports are validated and capped at 5 MB).

## PWA icons

Icons in `public/` were generated with `python3 scripts/generate-icons.py` (requires Pillow).
