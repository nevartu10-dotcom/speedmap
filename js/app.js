// Speedmap – app entry point.
// Plain ES modules, no build step.

export const APP_VERSION = '0.1.1';

// ---------- Service worker + update prompt ----------
async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.register('sw.js');

    const showUpdate = (worker) => {
      document.getElementById('update-toast').hidden = false;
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

registerServiceWorker();
