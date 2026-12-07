// 実データステージ: DEM地形メッシュ + OSM建物(押し出し) + 道路/鉄道リボン
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { GeoData } from './geo';
import { surfaceTexture } from './engine/textures';

type HFn = (x: number, z: number) => number;
const TINTS = [0xd8d0c0, 0xcac2b2, 0xbfc8cc, 0xdccdb4, 0xc9b8a6, 0xb8bfb4];

function buildingHeight(tags?: Record<string, string>): number {
  const h = parseFloat(tags?.height ?? '');
  if (Number.isFinite(h) && h > 2) return Math.min(h, 30);
  const lv = parseFloat(tags?.['building:levels'] ?? '');
  if (Number.isFinite(lv) && lv > 0) return Math.min(lv * 3.1, 30);
  return 6;
}

function buildBuildings(geo: GeoData, hfn: HFn): THREE.Mesh | null {
  const geos: THREE.BufferGeometry[] = [];
  geo.buildings.forEach((b, bi) => {
    const pts = b.points.slice(0, -1);
    if (pts.length < 3) return;
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    if (Math.abs(cx) > 640 || Math.abs(cz) > 680) return;
    const base = Math.min(...pts.map(p => hfn(p[0], p[1]))) - 0.8;
    const shape = new THREE.Shape();
    pts.forEach((p, i) => { const sx = p[0], sy = -p[1]; i ? shape.lineTo(sx, sy) : shape.moveTo(sx, sy); });
    const geo1 = new THREE.ExtrudeGeometry(shape, { depth: buildingHeight(b.tags), bevelEnabled: false });
    geo1.rotateX(-Math.PI / 2); geo1.translate(0, base, 0);
    const n = geo1.attributes.position.count, col = new THREE.Color(TINTS[bi % TINTS.length]);
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
    geo1.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    geos.push(geo1);
  });
  if (!geos.length) return null;
  const merged = mergeGeometries(geos)!;
  const mesh = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92 }));
  mesh.castShadow = false; mesh.receiveShadow = true;
  return mesh;
}

function ribbons(geo: GeoData, hfn: HFn, which: 'roads' | 'rails'): THREE.Mesh | null {
  const pos: number[] = [];
  const push = (x: number, z: number, lift: number) => pos.push(x, hfn(x, z) + lift, z);
  for (const f of geo[which]) {
    const width = which === 'rails' ? 3.4 : (f.kind === 'primary' || f.kind === 'secondary' || f.kind === 'trunk') ? 7
      : (f.kind === 'footway' || f.kind === 'path' || f.kind === 'steps') ? 1.6 : 4.2;
    // 長い区間は地形に沿うよう分割
    const pts: [number, number][] = [];
    for (let i = 0; i < f.points.length - 1; i++) {
      const [ax, az] = f.points[i], [bx, bz] = f.points[i + 1];
      const seg = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 9));
      for (let s = 0; s < seg; s++) pts.push([ax + (bx - ax) * s / seg, az + (bz - az) * s / seg]);
    }
    pts.push(f.points[f.points.length - 1]);
    const lift = which === 'rails' ? 0.1 : 0.07, hw = width / 2;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1;
      const px = -dz / len * hw, pz = dx / len * hw;
      const l0: [number, number] = [ax + px, az + pz], r0: [number, number] = [ax - px, az - pz];
      const l1: [number, number] = [bx + px, bz + pz], r1: [number, number] = [bx - px, bz - pz];
      push(...l0, lift); push(...l1, lift); push(...r0, lift);
      push(...r0, lift); push(...l1, lift); push(...r1, lift);
    }
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: which === 'rails' ? 0x3c3a38 : 0x55555c, roughness: 1, side: THREE.DoubleSide }));
  mesh.receiveShadow = true;
  return mesh;
}

export function buildRealStage(geo: GeoData, hfn: HFn): THREE.Group {
  const g = new THREE.Group();
  const dem = geo.dem!;
  const w = (dem.nx - 1) * dem.step, d = (dem.nz - 1) * dem.step;
  const cx = dem.x + w / 2, cz = dem.z + d / 2;
  const terr = new THREE.PlaneGeometry(w, d, dem.nx - 1, dem.nz - 1);
  terr.rotateX(-Math.PI / 2); terr.translate(cx, 0, cz);
  const pa = terr.attributes.position;
  for (let i = 0; i < pa.count; i++) pa.setY(i, hfn(pa.getX(i), pa.getZ(i)));
  terr.computeVertexNormals();
  const terrain = new THREE.Mesh(terr, new THREE.MeshStandardMaterial({ color: 0xaebba0, roughness: 1, map: surfaceTexture('grass', 110, 160) }));
  terrain.receiveShadow = true; g.add(terrain);
  const buildings = buildBuildings(geo, hfn); if (buildings) g.add(buildings);
  const roads = ribbons(geo, hfn, 'roads'); if (roads) g.add(roads);
  const rails = ribbons(geo, hfn, 'rails'); if (rails) g.add(rails);
  return g;
}
