# Speedmap

A mobile-first Progressive Web App (PWA).

## Stack

- Plain HTML, CSS and JavaScript (ES modules). No build step and no dependencies.
- Service worker (`sw.js`) for offline use and install-to-home-screen.
- Hash-based router (`#/map`, `#/list`, `#/settings`), so it works on any static host.

## Project structure

```
index.html            App shell (top bar, content area, bottom tab bar)
manifest.webmanifest  PWA manifest (name, colours, icons)
sw.js                 Service worker (offline cache + update flow)
_headers              Cache/security headers for Cloudflare Pages
css/app.css           Styles (mobile-first, safe-area aware, dark mode)
js/app.js             Router, views, online/offline status, SW registration
icons/                App icons (192, 512, maskable 512, apple-touch 180)
```

## Run locally

A service worker needs `http://localhost` or HTTPS, so don't open `index.html` as a file. Any static server works:

```bash
python3 -m http.server 8080
# or
npx serve .
```

Then open http://localhost:8080. To test on a phone on the same Wi‑Fi, use your computer's IP address. Note that the service worker only runs over HTTPS or on localhost, so use the deployed preview URL to test installing the app.

## Deploy (Cloudflare Pages)

- Framework preset: **None**
- Build command: *(leave empty)*
- Build output directory: `/`
- `main` = public release, `dev` = development (preview deployment)

## Releasing a new version

1. Bump `APP_VERSION` in `js/app.js`.
2. Bump `CACHE_VERSION` in `sw.js` (required, otherwise users keep the old cached files).
3. If you added new files that must work offline, add them to `APP_SHELL` in `sw.js`.

Installed users will see a "A new version is available" toast with a **Reload** button.

## Adding a view

Add an entry to `routes` in `js/app.js` and a matching link in the tab bar in `index.html`.
