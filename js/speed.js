// Speed colours, settings, geo maths and formatting helpers.

const SETTINGS_KEY = 'speedmap.settings';
export const DEFAULT_SETTINGS = { minSpeed: 30, maxSpeed: 100 };

// A time gap longer than this (e.g. app was in the background) is not drawn as a line.
export const GAP_MS = 30_000;

// Number of colour steps along the green → red gradient.
// Consecutive segments in the same step are merged into one line on the map.
const COLOR_STEPS = 20;

export function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY));
    if (s && Number.isFinite(s.minSpeed) && Number.isFinite(s.maxSpeed) && s.minSpeed < s.maxSpeed) {
      return { minSpeed: s.minSpeed, maxSpeed: s.maxSpeed };
    }
  } catch { /* storage unavailable or corrupt: fall back to defaults */ }
  return { ...DEFAULT_SETTINGS };
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch { /* ignore: settings just won't persist */ }
}

/** Position of a speed between min (0) and max (1), clamped. */
export function speedT(kmh, min, max) {
  if (!(max > min)) return 0;
  return Math.min(1, Math.max(0, (kmh - min) / (max - min)));
}

/** Rounds t to one of the colour steps. */
export function speedStep(kmh, min, max) {
  return Math.round(speedT(kmh, min, max) * COLOR_STEPS) / COLOR_STEPS;
}

/** Green (t=0) → yellow → red (t=1). */
export function colorForT(t) {
  const hue = Math.round(120 * (1 - t));
  return `hsl(${hue}, 85%, 42%)`;
}

export function speedColor(kmh, min, max) {
  return colorForT(speedStep(kmh, min, max));
}

/** Distance in metres between two points given as [lat, lng, ...]. */
export function distanceM(a, b) {
  const R = 6_371_000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * Trip statistics. Points are [lat, lng, timeMs, speedKmh].
 * Average speed = distance / total time (stops included).
 */
export function tripStats(points) {
  let distance = 0;
  let top = 0;
  for (let i = 0; i < points.length; i++) {
    if (i > 0) distance += distanceM(points[i - 1], points[i]);
    if (points[i][3] > top) top = points[i][3];
  }
  const duration = points.length > 1 ? points[points.length - 1][2] - points[0][2] : 0;
  const avg = duration > 0 ? (distance / (duration / 1000)) * 3.6 : 0;
  return { distance, duration, avg, top };
}

/**
 * Splits a trip into runs of equal colour so the map draws few, long lines.
 * Returns [{ color, latlngs: [[lat, lng], ...] }].
 */
export function colorRuns(points, min, max) {
  const runs = [];
  let cur = null;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (b[2] - a[2] > GAP_MS) { cur = null; continue; }
    const step = speedStep((a[3] + b[3]) / 2, min, max);
    if (!cur || cur.step !== step) {
      cur = { step, color: colorForT(step), latlngs: [[a[0], a[1]]] };
      runs.push(cur);
    }
    cur.latlngs.push([b[0], b[1]]);
  }
  return runs;
}

// ---------- Formatting ----------
export function formatDistance(m) {
  const km = m / 1000;
  return `${km.toFixed(km < 10 ? 2 : 1)} km`;
}

export function formatDuration(ms) {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatSpeed(kmh) {
  return `${Math.round(kmh)} km/h`;
}

export function formatDate(ms) {
  return new Date(ms).toLocaleString(undefined, {
    weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });
}

export function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}
