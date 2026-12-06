import * as THREE from 'three';

export interface Collider { minX: number; maxX: number; minZ: number; maxZ: number }
export const WALL_MATS: Record<string, { name: string; color: number; rough: number }> = {
  shikkui: { name: '漆喰（白）', color: 0xefe9dc, rough: .95 },
  wallpaper: { name: '壁紙（青）', color: 0x9db8c8, rough: .9 },
  woodpanel: { name: '木目パネル', color: 0xa9743f, rough: .8 },
  brick: { name: 'レンガ調', color: 0xa05844, rough: 1 },
  moss: { name: '廃墟（苔）', color: 0x77815f, rough: 1 },
};
export const FLOOR_MATS: Record<string, { name: string; color: number; rough: number }> = {
  wood: { name: 'フローリング', color: 0xb0804a, rough: .75 },
  darkwood: { name: '濃い木', color: 0x6e4525, rough: .8 },
  tatami: { name: '畳色', color: 0xc2b280, rough: 1 },
  tile: { name: 'タイル', color: 0xb9c4c6, rough: .4 },
  worn: { name: '廃墟（傷み）', color: 0x7d6a4d, rough: 1 },
};

export interface HouseRefs {
  group: THREE.Group; colliders: Collider[];
  wallMaterial: THREE.MeshStandardMaterial; floorMaterial: THREE.MeshStandardMaterial;
  debris: THREE.Group; lampLights: THREE.PointLight[];
}

const T = 0.12; // wall thickness
function wallSeg(list: Collider[], mat: THREE.Material, x1: number, z1: number, x2: number, z2: number, h = 2.6, y0 = 0.15): THREE.Mesh {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const m = new THREE.Mesh(new THREE.BoxGeometry(len, h, T), mat);
  m.position.set((x1 + x2) / 2, y0 + h / 2, (z1 + z2) / 2);
  m.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
  m.castShadow = true; m.receiveShadow = true;
  list.push({ minX: Math.min(x1, x2) - T / 2, maxX: Math.max(x1, x2) + T / 2, minZ: Math.min(z1, z2) - T / 2, maxZ: Math.max(z1, z2) + T / 2 });
  return m;
}

export function buildHouse(): HouseRefs {
  const g = new THREE.Group(); const colliders: Collider[] = [];
  const wallMaterial = new THREE.MeshStandardMaterial({ color: WALL_MATS.shikkui.color, roughness: .95 });
  const extMat = new THREE.MeshStandardMaterial({ color: 0xd8cfbc, roughness: .95 });
  const floorMaterial = new THREE.MeshStandardMaterial({ color: FLOOR_MATS.wood.color, roughness: .75 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: .85 });
  const tileRoof = new THREE.MeshStandardMaterial({ color: 0x4c5866, roughness: .9 });
  const tatamiMat = new THREE.MeshStandardMaterial({ color: 0xc2b280, roughness: 1 });

  // 土台・床 (12m x 8m, 床高0.15)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(12, 0.15, 8), floorMaterial);
  floor.position.y = 0.075; floor.receiveShadow = true; g.add(floor);
  // 和室の畳 (西側 4.5x5)
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.03, 1.6), tatamiMat);
    t.position.set(-5.2 + j * 1.48, 0.165, -3.1 + i * 1.65); t.receiveShadow = true; g.add(t);
  }
  // 外壁: 南(+Z)に玄関ドア開口 x∈[3.4,4.4] と縁側開口 x∈[-5.5,-0.5] を空ける
  g.add(wallSeg(colliders, extMat, -6, 4, -5, 4));
  g.add(wallSeg(colliders, extMat, -1, 4, 3.4, 4));
  g.add(wallSeg(colliders, extMat, 4.4, 4, 6, 4));
  g.add(wallSeg(colliders, extMat, -6, -4, 6, -4)); // 北
  g.add(wallSeg(colliders, extMat, -6, -4, -6, 4)); // 西
  g.add(wallSeg(colliders, extMat, 6, -4, 6, 4));   // 東
  // 南壁の開口上部（まぐさ）
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(4, 0.6, T), extMat);
  lintel.position.set(-3, 2.45, 4); g.add(lintel);
  const lintel2 = new THREE.Mesh(new THREE.BoxGeometry(1, 0.6, T), extMat);
  lintel2.position.set(3.9, 2.45, 4); g.add(lintel2);
  // 縁側側の障子 (開口の両端に固定, 中央は出入り可能)
  const shojiMat = new THREE.MeshStandardMaterial({ color: 0xfff6dd, roughness: .9, transparent: true, opacity: .85 });
  [[-4.6], [-1.4]].forEach(([x]) => { const s = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2, 0.05), shojiMat); s.position.set(x, 1.15, 4); g.add(s); });
  // 間仕切り: 和室|中央 x=-1.5, z=-4..0.2 にドア開口 z∈[-0.8,0.2]
  g.add(wallSeg(colliders, wallMaterial, -1.5, -4, -1.5, -0.8));
  g.add(wallSeg(colliders, wallMaterial, -1.5, 0.2, -1.5, 1.2));
  // 間仕切り: 書斎は和室の南 (z=1.2, x=-6..-1.5 開口なし=縁側から入る)
  g.add(wallSeg(colliders, wallMaterial, -6, 1.2, -1.5, 1.2));
  // 間仕切り: 台所|浴室 x=3.2, z=-4..0 開口 z∈[-1.6,-0.6]
  g.add(wallSeg(colliders, wallMaterial, 3.2, -4, 3.2, -1.6));
  g.add(wallSeg(colliders, wallMaterial, 3.2, -0.6, 3.2, 0));
  g.add(wallSeg(colliders, wallMaterial, 3.2, 0, 6, 0));
  // 窓 (北面・ガラス)
  const glass = new THREE.MeshStandardMaterial({ color: 0xbfe3ef, roughness: .1, metalness: .4, transparent: true, opacity: .55 });
  [[-3.5, -4], [1, -4], [4.6, -4]].forEach(([x, z]) => {
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 0.05), glass); w.position.set(x, 1.6, z); g.add(w);
  });
  // 縁側デッキ (南, z=4..5.3)
  const engawa = new THREE.Mesh(new THREE.BoxGeometry(9, 0.14, 1.3), dark);
  engawa.position.set(-1, 0.07, 4.65); engawa.receiveShadow = true; engawa.castShadow = true; g.add(engawa);
  // 屋根 (切妻, 瓦色)
  const roofL = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.12, 5.6), tileRoof);
  roofL.position.set(0, 3.9, -2.25); roofL.rotation.x = -0.5; roofL.castShadow = true; g.add(roofL);
  const roofR = roofL.clone(); roofR.position.z = 2.25; roofR.rotation.x = 0.5; g.add(roofR);
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.22, 0.5), tileRoof); ridge.position.set(0, 5.05, 0); g.add(ridge);
  // 三角妻
  const gableShape = new THREE.Shape([new THREE.Vector2(-4, 0), new THREE.Vector2(4, 0), new THREE.Vector2(0, 2.35)]);
  [-6, 6].forEach(x => {
    const geo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.1, bevelEnabled: false });
    const gm = new THREE.Mesh(geo, extMat); gm.rotation.y = Math.PI / 2; gm.position.set(x, 2.75, 0); g.add(gm);
  });
  // 天井照明
  const lampLights: THREE.PointLight[] = [];
  [[-3.7, -1.5], [1, 0], [4.6, -2], [-3.7, 2.6]].forEach(([x, z]) => {
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 0.22, 12), new THREE.MeshStandardMaterial({ color: 0xfff1cf, emissive: 0xffc37a, emissiveIntensity: .8 }));
    shade.position.set(x, 2.5, z); g.add(shade);
    const pl = new THREE.PointLight(0xffc37a, 0, 9, 1.6); pl.position.set(x, 2.3, z); g.add(pl); lampLights.push(pl);
  });
  // 台所シンク・浴槽 (固定設備)
  const sink = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.85, 0.6), new THREE.MeshStandardMaterial({ color: 0xdde6ea, roughness: .35 }));
  sink.position.set(4.6, 0.58, 0.45); sink.castShadow = true; g.add(sink); colliders.push({ minX: 3.7, maxX: 5.5, minZ: 0.15, maxZ: 0.75 });
  const tub = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.6, 0.9), new THREE.MeshStandardMaterial({ color: 0xeef4f6, roughness: .25 }));
  tub.position.set(5, 0.45, -3.3); tub.castShadow = true; g.add(tub); colliders.push({ minX: 4.25, maxX: 5.75, minZ: -3.75, maxZ: -2.85 });

  // 廃墟の残骸 (片付け対象)
  const debris = new THREE.Group(); debris.name = 'debris';
  const rubbleMat = new THREE.MeshStandardMaterial({ color: 0x6f6a5e, roughness: 1 });
  const brokenWood = new THREE.MeshStandardMaterial({ color: 0x4f3a26, roughness: 1 });
  [[-3, 0.6, -2.5], [0.8, 0.3, 1.8], [2, 0.25, -2], [-4.5, 0.4, 3], [1.5, 0.2, 3.2], [5, 0.3, 6.5], [-2, 0.25, 7]].forEach(([x, s, z], i) => {
    const d = new THREE.Mesh(new THREE.BoxGeometry(s * 2.2, s * .8, s * 1.6), i % 2 ? brokenWood : rubbleMat);
    d.position.set(x, 0.2, z); d.rotation.y = i * 1.1; d.castShadow = true; debris.add(d);
  });
  const fallen = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.5), brokenWood);
  fallen.position.set(0.5, 0.22, -0.5); fallen.rotation.set(0, .6, .12); debris.add(fallen);
  g.add(debris);

  // 庭 (25x25 敷地 + 外周)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x5d7d43, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; ground.name = 'ground'; g.add(ground);
  const pathMat = new THREE.MeshStandardMaterial({ color: 0xb9ac93, roughness: 1 });
  for (let i = 0; i < 5; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.7), pathMat); st.position.set(3.9, 0.01, 5.6 + i * 1.05); st.receiveShadow = true; g.add(st); }
  // 塀 (敷地25m四方, 南に門の開口)
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x77603f, roughness: 1 });
  const fenceSeg = (x1: number, z1: number, x2: number, z2: number) => { g.add(wallSeg(colliders, fenceMat, x1, z1, x2, z2, 1.1, 0)); };
  fenceSeg(-12.5, -12.5, 12.5, -12.5); fenceSeg(-12.5, -12.5, -12.5, 12.5); fenceSeg(12.5, -12.5, 12.5, 12.5);
  fenceSeg(-12.5, 12.5, 2.8, 12.5); fenceSeg(5, 12.5, 12.5, 12.5);
  // 木々・岩
  const trunk = new THREE.MeshStandardMaterial({ color: 0x5a4028, roughness: 1 });
  const leaf = new THREE.MeshStandardMaterial({ color: 0x47753a, roughness: 1 });
  [[-9, -8], [9, -9], [-10, 6], [8, 8], [-8, -2], [11, 2], [3, -10]].forEach(([x, z], i) => {
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(.18, .26, 2.2, 8), trunk); tr.position.set(x, 1.1, z); tr.castShadow = true; g.add(tr);
    const cr = new THREE.Mesh(new THREE.SphereGeometry(1.5 + (i % 3) * .3, 10, 8), leaf); cr.position.set(x, 3.1, z); cr.castShadow = true; g.add(cr);
    colliders.push({ minX: x - .35, maxX: x + .35, minZ: z - .35, maxZ: z + .35 });
  });
  [[-7, 5], [6, -6], [-4, 9]].forEach(([x, z]) => {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(.5), rubbleMat); r.position.set(x, .25, z); r.castShadow = true; g.add(r);
    colliders.push({ minX: x - .45, maxX: x + .45, minZ: z - .45, maxZ: z + .45 });
  });
  return { group: g, colliders, wallMaterial, floorMaterial, debris, lampLights };
}

/** 円(プレイヤー)とAABB群の衝突解決: 押し戻した位置を返す */
export function resolveCollision(x: number, z: number, radius: number, colliders: Collider[]): [number, number] {
  let px = x, pz = z;
  for (const c of colliders) {
    const nx = Math.max(c.minX, Math.min(px, c.maxX)); const nz = Math.max(c.minZ, Math.min(pz, c.maxZ));
    const dx = px - nx, dz = pz - nz; const d2 = dx * dx + dz * dz;
    if (d2 < radius * radius) {
      if (d2 > 1e-8) { const d = Math.sqrt(d2); px = nx + (dx / d) * radius; pz = nz + (dz / d) * radius; }
      else { // 中心が内部: 最も近い辺へ押し出す
        const l = px - c.minX, r = c.maxX - px, t = pz - c.minZ, b = c.maxZ - pz; const m = Math.min(l, r, t, b);
        if (m === l) px = c.minX - radius; else if (m === r) px = c.maxX + radius; else if (m === t) pz = c.minZ - radius; else pz = c.maxZ + radius;
      }
    }
  }
  return [px, pz];
}
