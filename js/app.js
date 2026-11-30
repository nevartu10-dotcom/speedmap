// Speedmap – app entry point.
// Plain ES modules, no build step. Add new views to `routes` below.

const routes = {
  map: () => `
    <section class="card">
      <h2>Map</h2>
      <p class="muted">Map view goes here.</p>
    </section>`,
  list: () => `
    <section class="card">
      <h2>List</h2>
      <p class="muted">List view goes here.</p>
    </section>`,
  settings: () => `
    <section class="card">
      <h2>Settings</h2>
      <p class="muted">Version ${APP_VERSION}</p>
    </section>`,
};

const DEFAULT_ROUTE = 'map';
export const APP_VERSION = '0.1.0';

// ---------- Router (hash-based, works on any static host) ----------
function currentRoute() {
  const name = location.hash.replace(/^#\/?/, '');
  return routes[name] ? name : DEFAULT_ROUTE;
}

function render() {
  const name = currentRoute();
  document.getElementById('app').innerHTML = routes[name]();
  document.querySelectorAll('.tabbar__item').forEach((el) => {
    if (el.dataset.route === name) el.setAttribute('aria-current', 'page');
    else el.removeAttribute('aria-current');
  });
}

window.addEventListener('hashchange', render);

// ---------- Online / offline indicator ----------
function updateNetStatus() {
  document.getElementById('net-status').hidden = navigator.onLine;
}
window.addEventListener('online', updateNetStatus);
window.addEventListener('offline', updateNetStatus);

// ---------- Service worker + update prompt ----------
async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.register('sw.js');

    const showUpdate = (worker) => {
      const toast = document.getElementById('update-toast');
      toast.hidden = false;
      document.getElementById('update-reload').onclick = () => {
        worker.postMessage({ type: 'SKIP_WAITING' });
      };
    };

    if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);

    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) {
          showUpdate(worker);
        }
      });
    });

    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) return;
      reloading = true;
      location.reload();
    });
  } catch (err) {
    console.warn('Service worker registration failed', err);
  }
}

render();
updateNetStatus();
registerServiceWorker();
