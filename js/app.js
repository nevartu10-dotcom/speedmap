// Speedmap – app entry point. Plain ES modules, no build step.

import * as db from './db.js';
import { Recorder } from './recorder.js';
import { MapView } from './mapview.js';
import {
  loadSettings, saveSettings, tripStats, speedColor,
  formatDistance, formatDuration, formatSpeed, formatDate, escapeHtml,
} from './speed.js';

export const APP_VERSION = '0.2.2';

const $ = (id) => document.getElementById(id);

const state = {
  settings: loadSettings(),
  trips: [], // newest first
};
const recorder = new Recorder();
let map;
let hudTimer = null;

// ---------- Toast ----------
let toastTimer = null;
function toast(message, ms = 3000) {
  const el = $('toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

// ---------- Router ----------
const VIEWS = ['map', 'trips', 'settings'];

function currentRoute() {
  const name = location.hash.replace(/^#\/?/, '');
  return VIEWS.includes(name) ? name : 'map';
}

function route() {
  const name = currentRoute();
  for (const v of VIEWS) $(`view-${v}`).hidden = v !== name;
  document.querySelectorAll('.tabbar__item').forEach((el) => {
    if (el.dataset.route === name) el.setAttribute('aria-current', 'page');
    else el.removeAttribute('aria-current');
  });
  if (name === 'map') map.refresh();
  if (name === 'trips') renderTrips();
  if (name === 'settings') renderSettings();
}

function showOnMap(trip) {
  if (currentRoute() !== 'map') {
    location.hash = '#/map';
    route(); // show the map view now; the hashchange event comes later
  }
  // Wait for the map view to be laid out before measuring it.
  requestAnimationFrame(() => map.focusTrip(trip));
}

// ---------- Legend ----------
function renderLegend() {
  const { minSpeed, maxSpeed } = state.settings;
  $('legend-min').textContent = minSpeed;
  $('legend-max').textContent = maxSpeed;
}

// ---------- Recording ----------
function updateRecordUi() {
  const on = recorder.active;
  const btn = $('rec-btn');
  btn.classList.toggle('rec-btn--recording', on);
  btn.setAttribute('aria-label', on ? 'Stop recording' : 'Start recording');
  $('rec-label').textContent = on ? 'Stop' : 'Record';
  $('hud').hidden = !on;
  document.body.classList.toggle('is-recording', on);
}

function updateHud() {
  const pts = recorder.points;
  const last = pts[pts.length - 1];
  const bar = $('hud-bar');
  if (last) {
    $('hud-speed').textContent = Math.round(last[3]);
    bar.style.background = speedColor(last[3], state.settings.minSpeed, state.settings.maxSpeed);
  } else {
    $('hud-speed').textContent = '–';
    bar.style.background = '';
  }
  $('hud-time').textContent = formatDuration(recorder.elapsedMs());
  $('hud-dist').textContent = formatDistance(recorder.distance);
}

async function startRecording() {
  try {
    await recorder.start();
  } catch (err) {
    toast(err.message);
    return;
  }
  map.clearLive();
  updateRecordUi();
  updateHud();
  hudTimer = setInterval(updateHud, 1000);
}

async function stopRecording() {
  clearInterval(hudTimer);
  let trip = null;
  try {
    trip = await recorder.stop();
  } catch {
    toast('Could not save the trip.');
  }
  map.clearLive();
  updateRecordUi();
  if (trip) {
    state.trips.unshift(trip);
    map.drawTrips(state.trips, state.settings);
    toast('Trip saved.');
  } else {
    toast('Trip too short – not saved.');
  }
}

recorder.addEventListener('point', (e) => {
  map.addLivePoint(e.detail.point, e.detail.prev, state.settings);
  updateHud();
});
recorder.addEventListener('status', (e) => {
  $('hud-status').textContent = e.detail.message;
});
recorder.addEventListener('fatal', async (e) => {
  await stopRecording();
  toast(e.detail.message, 6000);
});

$('rec-btn').addEventListener('click', () => {
  if (recorder.active) stopRecording();
  else startRecording();
});

$('locate-btn').addEventListener('click', async () => {
  const pts = recorder.points;
  try {
    await map.locate(pts[pts.length - 1]);
  } catch {
    toast('Could not get your location.');
  }
});

// ---------- Trips list ----------
function renderTrips() {
  const list = $('trip-list');
  if (!state.trips.length) {
    list.innerHTML = '<p class="empty">No trips yet. Tap <strong>Record</strong> on the map to record your first trip.</p>';
    return;
  }
  list.innerHTML = state.trips.map(tripCard).join('');
}

function tripCard(trip) {
  const s = tripStats(trip.points);
  const date = formatDate(trip.createdAt);
  const title = trip.name || date;
  return `
    <article class="trip card" data-id="${escapeHtml(trip.id)}">
      <button type="button" class="trip__head" data-action="show">
        <span class="trip__title">${escapeHtml(title)}</span>
        ${trip.name ? `<span class="trip__date">${escapeHtml(date)}</span>` : ''}
      </button>
      <dl class="trip__stats">
        <div><dt>Distance</dt><dd>${formatDistance(s.distance)}</dd></div>
        <div><dt>Duration</dt><dd>${formatDuration(s.duration)}</dd></div>
        <div><dt>Average</dt><dd>${formatSpeed(s.avg)}</dd></div>
        <div><dt>Top speed</dt><dd>${formatSpeed(s.top)}</dd></div>
      </dl>
      <div class="trip__actions">
        <button type="button" class="btn" data-action="show">Show on map</button>
        <button type="button" class="btn" data-action="rename">Rename</button>
        <button type="button" class="btn btn--danger" data-action="delete">Delete</button>
      </div>
    </article>`;
}

function renameForm(trip) {
  return `
    <form class="rename" data-id="${escapeHtml(trip.id)}">
      <input name="name" type="text" maxlength="60" value="${escapeHtml(trip.name)}"
        placeholder="${escapeHtml(formatDate(trip.createdAt))}" aria-label="Trip name">
      <button type="submit" class="btn btn--primary">Save</button>
      <button type="button" class="btn" data-action="cancel-rename">Cancel</button>
    </form>`;
}

const findTrip = (id) => state.trips.find((t) => t.id === id);

$('trip-list').addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const card = btn.closest('.trip');
  const trip = card && findTrip(card.dataset.id);
  if (!trip) return;

  switch (btn.dataset.action) {
    case 'show':
      showOnMap(trip);
      break;

    case 'rename': {
      card.querySelector('.trip__actions').outerHTML = renameForm(trip);
      const input = card.querySelector('.rename input');
      input.focus();
      input.select();
      break;
    }

    case 'cancel-rename':
      renderTrips();
      break;

    case 'delete':
      if (btn.dataset.armed) {
        try {
          await db.deleteTrip(trip.id);
        } catch {
          toast('Could not delete the trip.');
          return;
        }
        state.trips = state.trips.filter((t) => t !== trip);
        renderTrips();
        map.drawTrips(state.trips, state.settings);
        toast('Trip deleted.');
      } else {
        btn.dataset.armed = '1';
        btn.textContent = 'Tap again to delete';
        setTimeout(() => {
          if (btn.isConnected) {
            delete btn.dataset.armed;
            btn.textContent = 'Delete';
          }
        }, 3000);
      }
      break;
  }
});

$('trip-list').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const trip = findTrip(form.dataset.id);
  if (!trip) return;
  const name = form.elements.name.value.trim().slice(0, 60);
  const old = trip.name;
  trip.name = name;
  try {
    await db.putTrip(trip);
  } catch {
    trip.name = old;
    toast('Could not rename the trip.');
  }
  renderTrips();
  map.drawTrips(state.trips, state.settings);
});

// ---------- Settings ----------
function renderSettings() {
  $('min-speed').value = state.settings.minSpeed;
  $('max-speed').value = state.settings.maxSpeed;
  $('settings-error').hidden = true;
  updatePreview();
}

function updatePreview() {
  $('preview-min').textContent = `${$('min-speed').value || '–'} km/h`;
  $('preview-max').textContent = `${$('max-speed').value || '–'} km/h`;
}

$('min-speed').addEventListener('input', updatePreview);
$('max-speed').addEventListener('input', updatePreview);

$('settings-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const min = Number($('min-speed').value);
  const max = Number($('max-speed').value);
  const err = $('settings-error');
  let message = '';
  if ($('min-speed').value === '' || $('max-speed').value === '') message = 'Enter both speeds.';
  else if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max > 400) message = 'Speeds must be between 0 and 400 km/h.';
  else if (min >= max) message = 'Maximum speed must be higher than minimum speed.';
  if (message) {
    err.textContent = message;
    err.hidden = false;
    return;
  }
  err.hidden = true;
  state.settings = { minSpeed: Math.round(min), maxSpeed: Math.round(max) };
  saveSettings(state.settings);
  renderLegend();
  map.drawTrips(state.trips, state.settings);
  toast('Settings saved.');
});

// ---------- Service worker + update prompt ----------
async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.register('sw.js');

    const showUpdate = (worker) => {
      $('update-toast').hidden = false;
      $('update-reload').onclick = () => {
        if (recorder.active) {
          toast('Stop the recording first, then reload.');
          return;
        }
        worker.postMessage({ type: 'SKIP_WAITING' });
      };
    };

    if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);

    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) showUpdate(worker);
      });
    });

    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading || recorder.active) return;
      reloading = true;
      location.reload();
    });
  } catch (err) {
    console.warn('Service worker registration failed', err);
  }
}

// ---------- Start ----------
async function loadTrips() {
  let all = [];
  try {
    all = await db.getAllTrips();
  } catch {
    toast('Could not open trip storage on this device.', 6000);
    return;
  }
  // A trip still marked as recording means the app was closed mid-trip: keep what was saved.
  let recovered = false;
  for (const t of all) {
    if (!t.recording) continue;
    if (t.points.length >= 2) {
      t.recording = false;
      await db.putTrip(t).catch(() => {});
      recovered = true;
    } else {
      await db.deleteTrip(t.id).catch(() => {});
    }
  }
  state.trips = all.filter((t) => !t.recording).sort((a, b) => b.createdAt - a.createdAt);
  if (recovered) toast('An unfinished recording was saved to your trips.', 5000);
}

async function init() {
  $('app-version').textContent = APP_VERSION;
  map = new MapView($('map'));
  if (!map.ok) $('map-error').hidden = false;
  renderLegend();
  updateRecordUi();
  window.addEventListener('hashchange', route);
  await loadTrips();
  map.drawTrips(state.trips, state.settings);
  route();
  registerServiceWorker();
}

init();
