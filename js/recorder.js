// GPS trip recorder.
// Events: 'point' {point, prev}, 'status' {message}, 'fatal' {message}

import * as db from './db.js';
import { distanceM } from './speed.js';

const MAX_ACCURACY_M = 50;   // ignore fixes less accurate than this
const SAVE_EVERY_MS = 10_000; // autosave so a crash or reload doesn't lose the trip

const round = (n, d) => Math.round(n * 10 ** d) / 10 ** d;

export class Recorder extends EventTarget {
  constructor() {
    super();
    this.active = false;
    this.trip = null;
    this.watchId = null;
    this.wakeLock = null;
    this.startedAt = 0;
    this.distance = 0;
    this.lastSave = 0;

    // The screen wake lock is released when the page is hidden; take it back on return.
    document.addEventListener('visibilitychange', () => {
      if (this.active && document.visibilityState === 'visible') this.#lock();
    });
  }

  get points() {
    return this.trip ? this.trip.points : [];
  }

  elapsedMs() {
    return this.active ? Date.now() - this.startedAt : 0;
  }

  async start() {
    if (this.active) return;
    if (!('geolocation' in navigator)) throw new Error('This device does not support location.');

    this.startedAt = Date.now();
    this.trip = {
      id: this.startedAt.toString(36),
      name: '',
      createdAt: this.startedAt,
      recording: true,
      points: [],
    };
    this.distance = 0;
    this.active = true;

    this.watchId = navigator.geolocation.watchPosition(
      (pos) => this.#onPosition(pos),
      (err) => this.#onError(err),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 },
    );
    this.#emit('status', { message: 'Waiting for GPS…' });

    await this.#lock();
    try { await navigator.storage?.persist?.(); } catch { /* optional */ }
    await db.putTrip(this.trip).catch(() => {});
    this.lastSave = Date.now();
  }

  /** Stops recording. Returns the saved trip, or null if it was too short to keep. */
  async stop() {
    if (!this.active) return null;
    navigator.geolocation.clearWatch(this.watchId);
    this.watchId = null;
    this.active = false;
    this.#unlock();

    const trip = this.trip;
    this.trip = null;
    trip.recording = false;
    if (trip.points.length < 2) {
      await db.deleteTrip(trip.id).catch(() => {});
      return null;
    }
    await db.putTrip(trip);
    return trip;
  }

  #onPosition(pos) {
    if (!this.active) return;
    const c = pos.coords;
    if (c.accuracy > MAX_ACCURACY_M) {
      this.#emit('status', { message: `Weak GPS signal (±${Math.round(c.accuracy)} m)` });
      return;
    }

    const pts = this.trip.points;
    const prev = pts[pts.length - 1];
    const t = pos.timestamp || Date.now();
    if (prev && t <= prev[2]) return;

    const here = [c.latitude, c.longitude];
    let kmh;
    if (typeof c.speed === 'number' && c.speed >= 0) {
      kmh = c.speed * 3.6; // speed from the GPS chip (most accurate)
    } else if (prev) {
      kmh = (distanceM(prev, here) / ((t - prev[2]) / 1000)) * 3.6;
    } else {
      kmh = 0;
    }

    const point = [round(c.latitude, 6), round(c.longitude, 6), t, round(kmh, 1)];
    if (prev) this.distance += distanceM(prev, point);
    pts.push(point);

    this.#emit('status', { message: '' });
    this.#emit('point', { point, prev });

    if (Date.now() - this.lastSave > SAVE_EVERY_MS) {
      this.lastSave = Date.now();
      db.putTrip(this.trip).catch(() => {});
    }
  }

  #onError(err) {
    if (err.code === 1) {
      this.#emit('fatal', {
        message: 'Location permission denied. Allow location for this site in your browser settings.',
      });
    } else {
      this.#emit('status', { message: 'Waiting for GPS…' });
    }
  }

  async #lock() {
    try {
      if ('wakeLock' in navigator) this.wakeLock = await navigator.wakeLock.request('screen');
    } catch { /* not supported or refused: recording still works while the screen is on */ }
  }

  #unlock() {
    this.wakeLock?.release().catch(() => {});
    this.wakeLock = null;
  }

  #emit(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }
}
