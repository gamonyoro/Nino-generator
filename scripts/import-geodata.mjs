// 実データ取り込み (NINOMIYA-RUSH の scripts/import-geodata.mjs を移植・改変, 2026-12-07)
// OSM (ODbL): 建物フットプリント・道路・鉄道 / 国土地理院 DEM (利用規約): 標高グリッド
// 出力: public/data/geodata.json (座標は原点=地点B からのローカルメートルへ変換済み)
import { writeFile, mkdir } from 'node:fs/promises';

const origin = { lat: 35.303488, lon: 139.259564 }; // 仕様の地点B
const bounds = [35.2977, 139.2530, 35.3059, 139.2599]; // 二宮駅〜ラディアン〜地点B
const UA = 'RebuildNinomiya/0.05 (+https://gamonyoro.github.io/Nino-generator/)';
const ft = (url, o = {}) => fetch(url, { ...o, headers: { 'User-Agent': UA, ...(o.headers || {}) }, signal: AbortSignal.timeout(180000) });
const MX = 111320 * Math.cos(origin.lat * Math.PI / 180), MZ = 111132;
const proj = (lon, lat) => [Math.round((lon - origin.lon) * MX * 10) / 10, Math.round(-(lat - origin.lat) * MZ * 10) / 10];

const data = { origin, buildings: [], roads: [], rails: [], dem: null, sources: [] };

// ---- OSM ----
{
  const bbox = bounds.join(',');
  const q = `[out:json][timeout:90];(way["building"](${bbox});way["highway"](${bbox});way["railway"="rail"](${bbox}););out tags geom;`;
  const res = await ft('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: q }) });
  if (!res.ok) throw new Error('Overpass HTTP ' + res.status);
  const raw = await res.json();
  const ways = raw.elements.filter(w => w.type === 'way' && Array.isArray(w.geometry) && w.geometry.length > 1 && w.tags);
  for (const w of ways) {
    const pts = w.geometry.map(p => proj(p.lon, p.lat));
    if (w.tags.building) {
      if (pts.length >= 4 && pts[0][0] === pts.at(-1)[0] && pts[0][1] === pts.at(-1)[1]) {
        const tags = {}; for (const k of ['building', 'building:levels', 'height', 'name']) if (w.tags[k]) tags[k] = w.tags[k];
        data.buildings.push({ id: w.id, tags, points: pts });
      }
    } else if (w.tags.highway) data.roads.push({ id: w.id, kind: w.tags.highway, points: pts });
    else if (w.tags.railway) data.rails.push({ id: w.id, points: pts });
  }
  data.sources.push({ name: 'OpenStreetMap', url: 'https://www.openstreetmap.org/copyright', license: 'ODbL 1.0', bbox: bounds, retrieved: new Date().toISOString() });
  console.log(`OSM: buildings=${data.buildings.length} roads=${data.roads.length} rails=${data.rails.length}`);
}

// ---- GSI DEM (テキストタイル方式, RUSHと同一手法) ----
const cache = new Map();
async function tile(layer, zoom, x, y) {
  const key = `${layer}/${zoom}/${x}/${y}`;
  if (!cache.has(key)) cache.set(key, (async () => {
    const r = await ft(`https://cyberjapandata.gsi.go.jp/xyz/${key}.txt`);
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('GSI HTTP ' + r.status);
    const rows = (await r.text()).trim().split(/\r?\n/).map(row => row.split(','));
    return rows.length === 256 ? rows : null;
  })());
  return cache.get(key);
}
async function sample(lon, lat, layer, zoom) {
  const size = 256 * 2 ** zoom, r = lat * Math.PI / 180;
  const px = Math.floor((lon + 180) / 360 * size), py = Math.floor((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * size);
  const grid = await tile(layer, zoom, px >> 8, py >> 8);
  const v = grid?.[py & 255]?.[px & 255];
  return v && v !== 'e' && Number.isFinite(Number(v)) ? Number(v) : null;
}
{
  const x0 = -600, z0 = -280, step = 10, nx = 64, nz = 93;
  const elevations = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const lon = origin.lon + (x0 + i * step) / MX, lat = origin.lat - (z0 + j * step) / MZ;
    elevations.push(await sample(lon, lat, 'dem5a', 15) ?? await sample(lon, lat, 'dem5b', 15) ?? await sample(lon, lat, 'dem', 14));
  }
  const valid = elevations.filter(v => v !== null);
  data.dem = { x: x0, z: z0, step, nx, nz, elevations };
  data.sources.push({ name: '国土地理院 数値標高モデル', url: 'https://maps.gsi.go.jp/development/ichiran.html', license: '国土地理院コンテンツ利用規約', layers: ['dem5a', 'dem5b', 'dem'], retrieved: new Date().toISOString() });
  console.log(`GSI DEM: ${nx}x${nz} samples, valid=${valid.length}, min=${Math.min(...valid).toFixed(1)}m max=${Math.max(...valid).toFixed(1)}m`);
}

await mkdir(new URL('../public/data/', import.meta.url), { recursive: true });
await writeFile(new URL('../public/data/geodata.json', import.meta.url), JSON.stringify(data) + '\n');
console.log('WROTE public/data/geodata.json');
