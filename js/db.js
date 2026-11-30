// Trip storage in IndexedDB (on the device only).
// Trip: { id, name, createdAt, recording, points: [[lat, lng, timeMs, speedKmh], ...] }

const DB_NAME = 'speedmap';
const STORE = 'trips';
let dbPromise = null;

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore(STORE, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

async function run(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export const getAllTrips = () => run('readonly', (s) => s.getAll());
export const putTrip = (trip) => run('readwrite', (s) => s.put(trip));
export const deleteTrip = (id) => run('readwrite', (s) => s.delete(id));
