// 実データ (OSM + 国土地理院DEM) の型・読み込み・地形高さ
// NINOMIYA-RUSH の src/geo.ts を移植・改変 (2026-12-07)。座標は取込時にローカルmへ変換済み。
export interface DemGrid { x: number; z: number; step: number; nx: number; nz: number; elevations: (number | null)[] }
export interface GeoFeature { id: number; tags?: Record<string, string>; kind?: string; points: [number, number][] }
export interface GeoData {
  buildings: GeoFeature[]; roads: GeoFeature[]; rails: GeoFeature[];
  dem: DemGrid | null; sources: { name: string; license: string }[];
}

export async function loadGeo(): Promise<GeoData | null> {
  try {
    const r = await fetch('data/geodata.json');
    if (!r.ok) return null;
    const d = await r.json();
    if (!Array.isArray(d.buildings) || !d.dem) return null;
    return d as GeoData;
  } catch { return null; }
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export function smoothstep(a: number, b: number, v: number) { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); }

/** DEM双線形補間 (生の標高m)。範囲外・欠測は null */
export function demHeight(dem: DemGrid, x: number, z: number): number | null {
  const u = (x - dem.x) / dem.step, v = (z - dem.z) / dem.step;
  const i = Math.floor(u), j = Math.floor(v);
  if (i < 0 || j < 0 || i >= dem.nx - 1 || j >= dem.nz - 1) return null;
  const p = j * dem.nx + i;
  const a = dem.elevations[p], b = dem.elevations[p + 1], c = dem.elevations[p + dem.nx], d = dem.elevations[p + dem.nx + 1];
  if (a == null || b == null || c == null || d == null) return null;
  return (a + (b - a) * (u - i)) * (1 - (v - j)) + (c + (d - c) * (u - i)) * (v - j);
}

/** ゲーム用 height 関数: 原点(家の敷地)を0にし、敷地周辺は平坦化する */
export function makeHeightFn(dem: DemGrid): (x: number, z: number) => number {
  const h0 = demHeight(dem, 0, 0) ?? 0;
  return (x, z) => {
    const raw = demHeight(dem, x, z);
    if (raw == null) return 0;
    const dx = Math.max(0, Math.abs(x) - 20), dz = Math.max(0, Math.abs(z) - 16);
    const f = smoothstep(15, 65, Math.hypot(dx, dz));
    return (raw - h0) * f;
  };
}
