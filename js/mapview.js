// Map screen built on Leaflet (loaded as a global `L` from the CDN in index.html).

import {
  colorRuns, speedColor, tripStats, GAP_MS,
  formatDistance, formatDuration, formatSpeed, formatDate, escapeHtml,
} from './speed.js';

const LINE = { weight: 5, opacity: 0.9, lineCap: 'round', lineJoin: 'round' };

export class MapView {
  constructor(el) {
    this.ok = typeof window.L !== 'undefined';
    this.follow = true;
    this.onFollowChange = null;
    if (!this.ok) return;

    this.map = L.map(el, { preferCanvas: true, zoomControl: false }).setView([62.5, 25.5], 5);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(this.map);

    this.tripsLayer = L.layerGroup().addTo(this.map);
    this.liveLayer = L.layerGroup().addTo(this.map);
    this.posMarker = null;

    this.map.on('dragstart', () => this.#setFollow(false));
  }

  refresh() {
    if (this.ok) this.map.invalidateSize();
  }

  /** Draws all saved trips in speed colours. */
  drawTrips(trips, { minSpeed, maxSpeed }) {
    if (!this.ok) return;
    this.tripsLayer.clearLayers();
    for (const trip of trips) {
      const popup = this.#popupHtml(trip);
      for (const run of colorRuns(trip.points, minSpeed, maxSpeed)) {
        L.polyline(run.latlngs, { ...LINE, color: run.color })
          .bindPopup(popup)
          .addTo(this.tripsLayer);
      }
    }
  }

  /** Zooms to one trip. */
  focusTrip(trip) {
    if (!this.ok || trip.points.length < 2) return;
    this.#setFollow(false);
    this.refresh();
    this.map.fitBounds(trip.points.map((p) => [p[0], p[1]]), { padding: [48, 48] });
  }

  // ---------- Live recording ----------
  clearLive() {
    if (this.ok) this.liveLayer.clearLayers();
    this.posMarker = null;
  }

  addLivePoint(point, prev, { minSpeed, maxSpeed }) {
    if (!this.ok) return;
    const ll = [point[0], point[1]];
    if (prev && point[2] - prev[2] <= GAP_MS) {
      L.polyline([[prev[0], prev[1]], ll], {
        ...LINE, color: speedColor((prev[3] + point[3]) / 2, minSpeed, maxSpeed),
      }).addTo(this.liveLayer);
    }
    this.#showPosition(ll);
    if (this.follow) {
      if (!prev) this.map.setView(ll, Math.max(this.map.getZoom(), 16));
      else this.map.panTo(ll, { animate: true });
    }
  }

  /** Centers on the user: last recorded point if recording, otherwise a one-off GPS fix. */
  locate(lastPoint) {
    if (!this.ok) return Promise.resolve();
    this.#setFollow(true);
    if (lastPoint) {
      this.map.setView([lastPoint[0], lastPoint[1]], Math.max(this.map.getZoom(), 16));
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition((pos) => {
        const ll = [pos.coords.latitude, pos.coords.longitude];
        this.#showPosition(ll);
        this.map.setView(ll, 15);
        resolve();
      }, reject, { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 });
    });
  }

  #showPosition(ll) {
    if (!this.posMarker) {
      this.posMarker = L.circleMarker(ll, {
        radius: 8, color: '#fff', weight: 3, fillColor: '#2f7bf6', fillOpacity: 1,
      }).addTo(this.liveLayer);
    } else {
      this.posMarker.setLatLng(ll);
      this.posMarker.bringToFront();
    }
  }

  #setFollow(on) {
    if (this.follow === on) return;
    this.follow = on;
    this.onFollowChange?.(on);
  }

  #popupHtml(trip) {
    const s = tripStats(trip.points);
    const title = trip.name || formatDate(trip.createdAt);
    return `<strong>${escapeHtml(title)}</strong><br>
      ${formatDistance(s.distance)} · ${formatDuration(s.duration)}<br>
      Avg ${formatSpeed(s.avg)} · Top ${formatSpeed(s.top)}`;
  }
}
