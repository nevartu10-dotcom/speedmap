# Speedmap

A mobile-first Progressive Web App (PWA) that records your drives and shows your speed on the map.

## Features

- **Record / Stop** button on the map. The path is drawn live in speed colours.
- Speed colours: minimum speed = green, maximum speed = red, gradient in between. Min/max are set in **Settings** (default 30–100 km/h).
- Live display of current speed, time and distance while recording.
- All saved trips are drawn on the map. Tap a line for its stats.
- **Trips** list with distance, duration, average and top speed, plus Show on map, Rename and Delete.
- Trips are stored on the phone only (IndexedDB). An interrupted recording is recovered on next start.

**Limitation:** a web app gets GPS only while it is open on screen. The app keeps the screen on while recording, but switching apps or locking the phone pauses recording, and the gap is not drawn.

## Stack

- Plain HTML, CSS and JavaScript (ES modules). No build step.
- [Leaflet](https://leafletjs.com) 1.9.4 from unpkg.com for the map, OpenStreetMap tiles.
- Service worker (`sw.js`) for offline use and install-to-home-screen.

## Project structure

```
index.html            Map, Trips and Settings views + tab bar
manifest.webmanifest  PWA manifest (name, colours, icons)
sw.js                 Service worker (offline cache + update flow)
_headers              Cache/security headers for Cloudflare Pages
css/app.css           Base styles (safe-area aware, dark mode)
js/app.js             Entry point: views, trips list, settings, SW registration
js/recorder.js        GPS recording, screen wake lock, autosave
js/mapview.js         Leaflet map: saved trips, live path, locate
js/speed.js           Speed colours, settings, distance/stats, formatting
js/db.js              Trip storage (IndexedDB)
icons/                App icons (192, 512, maskable 512, apple-touch 180)
```

## Run locally

A service worker needs `http://localhost` or HTTPS, so don't open `index.html` as a file. Any static server works:

```bash
python3 -m http.server 8080
# or
npx serve .
```

Then open http://localhost:8080. To test on a phone on the same Wi‑Fi, use your computer's IP address. Note that the service worker only runs over HTTPS or on localhost, so use the GitHub Pages URL to test installing the app.

## Deploy (GitHub Pages)

The app is served straight from the repo with GitHub Pages:

- Settings → Pages → Source: **Deploy from a branch**, Branch: `main`, folder `/ (root)`
- Live URL: https://nevartu10-dotcom.github.io/speedmap/
- `main` = what's live, `dev` = development. Merge `dev` into `main` to publish.
- `.nojekyll` makes GitHub serve the files as-is.
- GitHub Pages on the free plan needs the repo to stay **public**.
- All paths are relative, so the app works under the `/speedmap/` sub-path.
- `_headers` is only used by Cloudflare Pages/Netlify. GitHub Pages ignores it, which is fine.

## Releasing a new version

1. Bump `APP_VERSION` in `js/app.js`.
2. Bump `CACHE_VERSION` in `sw.js` (required, otherwise users keep the old cached files).
3. If you added new files that must work offline, add them to `APP_SHELL` in `sw.js`.

Installed users will see a "A new version is available" toast with a **Reload** button.
