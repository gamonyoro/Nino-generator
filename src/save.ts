export interface PlacedData { id: string; assetId: string; x: number; y: number; z: number; rotY: number; photo?: string }
export interface WorldSave {
  schemaVersion: 1;
  wallMat: string; floorMat: string; timeOfDay: number; cleaned: boolean;
  placed: PlacedData[];
}
export const defaultSave = (): WorldSave => ({
  schemaVersion: 1, wallMat: 'shikkui', floorMat: 'wood', timeOfDay: 10, cleaned: false,
  placed: [
    { id: 'seed1', assetId: 'kotatsu', x: -3.7, y: 0.15, z: -1.5, rotY: 0 },
    { id: 'seed2', assetId: 'bookshelf', x: -5.4, y: 0.15, z: 2.6, rotY: 0 },
    { id: 'seed3', assetId: 'lamp', x: -1.2, y: 0.15, z: -3.4, rotY: 0 },
  ],
});

const DB = 'rebuild-ninomiya'; const STORE = 'world';
function openDb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(STORE); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
export async function saveWorld(data: WorldSave): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((res, rej) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(JSON.parse(JSON.stringify(data)), 'main');
      tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error);
    });
  } catch { localStorage.setItem('rebuild-ninomiya-save', JSON.stringify(data)); }
}
export async function loadWorld(): Promise<WorldSave | null> {
  try {
    const db = await openDb();
    const v = await new Promise<any>((res, rej) => {
      const rq = db.transaction(STORE).objectStore(STORE).get('main');
      rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
    });
    if (v && v.schemaVersion === 1) return v as WorldSave;
  } catch { /* fall through */ }
  const raw = localStorage.getItem('rebuild-ninomiya-save');
  if (raw) { try { const v = JSON.parse(raw); if (v.schemaVersion === 1) return v; } catch {} }
  return null;
}
export async function clearWorld(): Promise<void> {
  try { const db = await openDb(); db.transaction(STORE, 'readwrite').objectStore(STORE).delete('main'); } catch {}
  localStorage.removeItem('rebuild-ninomiya-save');
}
export function snap(v: number, enabled: boolean, step = 0.25): number {
  return enabled ? Math.round(v / step) * step : v;
}
