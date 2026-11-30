# Speedmap – notes for Claude

Mobile-first PWA. Keep these conventions:

- **No build step.** Plain HTML/CSS/ES modules served as static files. Don't add a bundler or framework unless the owner asks for one.
- **Mobile first.** Design for a phone in portrait mode. Touch targets ≥ 44px. Respect `env(safe-area-inset-*)`.
- **Offline.** Any new file the app needs to start must be added to `APP_SHELL` in `sw.js`.
- **Releases.** On every change that ships, bump `CACHE_VERSION` in `sw.js` and `APP_VERSION` in `js/app.js` together.
- **Third-party requests.** Leaflet 1.9.4 is loaded from unpkg.com and cached by the service worker. Map tiles (OpenStreetMap) are not cached. Handle offline failures in the UI.
- **Data.** Trips live in IndexedDB (`js/db.js`), settings in localStorage. Points are `[lat, lng, timeMs, speedKmh]`.
- **Secrets** never go in the repo. This is a static client app, so any key in it is public.
- **Branches.** `main` is the public release, `dev` is for development. Work on `dev` unless told otherwise.
- **Hosting.** GitHub Pages from `main` (https://nevartu10-dotcom.github.io/speedmap/). Keep all paths relative, since the app runs under `/speedmap/`. No Cloudflare for now.
- **Language.** UI text in English.
