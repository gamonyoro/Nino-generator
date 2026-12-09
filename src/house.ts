import * as THREE from 'three';
import { surfaceTexture } from './engine/textures';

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
  /** 0.10: モデル外殻に合わせた当たり判定 (共有分 + シェル実測分)。モデル読込成功時に main.ts が切替える */
  collidersModel: Collider[];
  /** 0.10: 床メッシュ。モデル時にシェルのフットプリントへリサイズする */
  floorMesh: THREE.Mesh;
  /** 0.10: 畳グループ。モデル時にシェル内寸 (西壁内面〜間仕切り) へ寄せる */
  tatamiGroup: THREE.Group;
  wallMaterial: THREE.MeshStandardMaterial; floorMaterial: THREE.MeshStandardMaterial;
  debris: THREE.Group; lampLights: THREE.PointLight[]; susuwatari: THREE.Group;
  roofMaterial: THREE.MeshStandardMaterial; extMaterial: THREE.MeshStandardMaterial;
  /** 外観専用グループ (外壁・屋根・洋館棟など)。0.08: 実モデル読込後に非表示化する */
  exterior: THREE.Group;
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
  const outerOld: Collider[] = []; // 旧・手続き外壁ぶん (モデル不在時のフォールバック用に分離)
  const exterior = new THREE.Group(); exterior.name = 'exterior'; g.add(exterior);
  const wallMaterial = new THREE.MeshStandardMaterial({ color: WALL_MATS.shikkui.color, roughness: .95, map: surfaceTexture('plaster', 4, 1) });
  const extMat = new THREE.MeshStandardMaterial({ color: 0xf0ead8, roughness: .95, map: surfaceTexture('plaster', 4, 1) });
  const floorMaterial = new THREE.MeshStandardMaterial({ color: FLOOR_MATS.wood.color, roughness: .75, map: surfaceTexture('wood', 5, 3) });
  const dark = new THREE.MeshStandardMaterial({ color: 0x8a6844, roughness: .85, map: surfaceTexture('wood', 3, 1) });
  const tileRoof = new THREE.MeshStandardMaterial({ color: 0x96543e, roughness: .85, map: surfaceTexture('roof', 9, 3) });
  const tatamiMat = new THREE.MeshStandardMaterial({ color: 0xd8cc9e, roughness: 1, map: surfaceTexture('tatami', 1, 1) });

  // 土台・床 (12m x 8m, 床高0.15)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(12, 0.15, 8), floorMaterial);
  floor.position.y = 0.075; floor.receiveShadow = true; g.add(floor);
  // 和室の畳 (西側 4.5x5)。0.10: モデル時にシェル内寸へ寄せるためグループ化
  const tatamiGroup = new THREE.Group(); g.add(tatamiGroup);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.03, 1.6), tatamiMat);
    t.position.set(-5.2 + j * 1.48, 0.165, -3.1 + i * 1.65); t.receiveShadow = true; tatamiGroup.add(t);
  }
  // 外壁: 南(+Z)に玄関ドア開口 x∈[3.4,4.4] と縁側開口 x∈[-5.5,-0.5] を空ける
  // 0.10: 外壁ぶんは outerOld に分離 (モデル時はシェル実測コライダに差し替えるため)
  exterior.add(wallSeg(outerOld, extMat, -6, 4, -5, 4));
  exterior.add(wallSeg(outerOld, extMat, -1, 4, 3.4, 4));
  exterior.add(wallSeg(outerOld, extMat, 4.4, 4, 6, 4));
  exterior.add(wallSeg(outerOld, extMat, -6, -4, 6, -4)); // 北
  exterior.add(wallSeg(outerOld, extMat, -6, -4, -6, 4)); // 西
  exterior.add(wallSeg(outerOld, extMat, 6, -4, 6, 4));   // 東
  colliders.push(...outerOld);
  // 南壁の開口上部（まぐさ）
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(4, 0.6, T), extMat);
  lintel.position.set(-3, 2.45, 4); exterior.add(lintel);
  const lintel2 = new THREE.Mesh(new THREE.BoxGeometry(1, 0.6, T), extMat);
  lintel2.position.set(3.9, 2.45, 4); exterior.add(lintel2);
  // 縁側側の障子 (開口の両端に固定, 中央は出入り可能)
  const shojiMat = new THREE.MeshStandardMaterial({ color: 0xfff6dd, roughness: .9, transparent: true, opacity: .85 });
  [[-4.6], [-1.4]].forEach(([x]) => { const s = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2, 0.05), shojiMat); s.position.set(x, 1.15, 4); exterior.add(s); });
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
  [[-3.5], [1], [4.6]].forEach(([x]) => {
    const f = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1.26, 0.06), dark); f.position.set(x, 1.6, -4.09); exterior.add(f);
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 0.05), glass); w.position.set(x, 1.6, -4.13); exterior.add(w);
  });
  // 縁側デッキ (南, z=4..5.3)
  const engawa = new THREE.Mesh(new THREE.BoxGeometry(9, 0.14, 1.3), dark);
  engawa.position.set(-1, 0.07, 4.65); engawa.receiveShadow = true; engawa.castShadow = true; g.add(engawa);
  // 屋根 (切妻, 瓦色)
  const roofL = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.12, 5.6), tileRoof);
  roofL.position.set(0, 3.9, -2.25); roofL.rotation.x = -0.5; roofL.castShadow = true; exterior.add(roofL);
  const roofR = roofL.clone(); roofR.position.z = 2.25; roofR.rotation.x = 0.5; exterior.add(roofR);
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.22, 0.5), tileRoof); ridge.position.set(0, 5.05, 0); exterior.add(ridge);
  // 三角妻
  const gableShape = new THREE.Shape([new THREE.Vector2(-4, 0), new THREE.Vector2(4, 0), new THREE.Vector2(0, 2.35)]);
  [-6, 6].forEach(x => {
    const geo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.1, bevelEnabled: false });
    const gm = new THREE.Mesh(geo, extMat); gm.rotation.y = Math.PI / 2; gm.position.set(x, 2.75, 0); exterior.add(gm);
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

  // 洋館棟 (西側に張り出す2階建て・草壁家風のシルエット) — 外観専用
  const annex = new THREE.Group();
  const annexBody = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.6, 4.4), extMat);
  annexBody.position.set(-8.2, 1.95, 2.4); annexBody.castShadow = true; annexBody.receiveShadow = true; annex.add(annexBody);
  // 急勾配の切妻屋根 (棟は南北)
  const aAng = 0.72, aRise = 2.2 * Math.tan(aAng), aSlab = 3.1;
  [-1, 1].forEach(s => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(aSlab, 0.1, 4.9), tileRoof);
    slab.position.set(-8.2 + s * 1.05, 3.75 + aRise / 2, 2.4); slab.rotation.z = -s * aAng; slab.castShadow = true; annex.add(slab);
    const tri = new THREE.Shape([new THREE.Vector2(-2.2, 0), new THREE.Vector2(2.2, 0), new THREE.Vector2(0, aRise)]);
    const gg = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.1, bevelEnabled: false }), extMat);
    gg.position.set(-8.2, 3.75, 2.4 + s * 2.2 - 0.05); annex.add(gg);
  });
  const aRidge = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 4.9), tileRoof); aRidge.position.set(-8.2, 3.75 + aRise, 2.4); annex.add(aRidge);
  // 塔 (西の角, 円形窓つき)
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.88, 5.2, 12), extMat);
  tower.position.set(-10.3, 2.6, 0.35); tower.castShadow = true; annex.add(tower);
  const tRoof = new THREE.Mesh(new THREE.ConeGeometry(1.2, 1.7, 12), tileRoof);
  tRoof.position.set(-10.3, 6.05, 0.35); tRoof.castShadow = true; annex.add(tRoof);
  const roundWin = new THREE.Mesh(new THREE.CircleGeometry(0.3, 16), glass);
  roundWin.position.set(-11.18, 4.3, 0.35); roundWin.rotation.y = -Math.PI / 2; annex.add(roundWin);
  const roundFrame = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 8, 20), new THREE.MeshStandardMaterial({ color: 0xf7f3e8, roughness: .6 }));
  roundFrame.position.copy(roundWin.position); roundFrame.rotation.y = Math.PI / 2; annex.add(roundFrame);
  // 洋館の窓 (白枠+格子, 西面に上下2つ)
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xf7f3e8, roughness: .6 });
  [1.5, 3.1].forEach(y => {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 1.05), frameMat); f.position.set(-10.47, y, 2.6); annex.add(f);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.95, 0.85), glass); gl.position.set(-10.53, y, 2.6); annex.add(gl);
    const barV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 0.06), dark); barV.position.set(-10.55, y, 2.6); annex.add(barV);
    const barH = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.85), dark); barH.position.set(-10.55, y, 2.6); annex.add(barH);
  });
  // レンガ煙突 (洋館の屋根から)
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x9a5040, roughness: 1 });
  const aChimney = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.1, 0.55), brickMat);
  aChimney.position.set(-7.3, 6.1, 2.4); aChimney.castShadow = true; annex.add(aChimney);
  const aChimCap = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.7), dark); aChimCap.position.set(-7.3, 7.2, 2.4); annex.add(aChimCap);
  exterior.add(annex);
  { const ab: Collider = { minX: -11.2, maxX: -6, minZ: 0.1, maxZ: 4.7 }; colliders.push(ab); outerOld.push(ab); }
  // 本棟の煙突もレンガ色に
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.4, 0.6), brickMat);
  chimney.position.set(2.5, 4.9, -1.6); chimney.castShadow = true; exterior.add(chimney);
  // 本棟の柱・梁 (南面の構造材で古民家らしく)
  [[-6, 4.06], [6, 4.06], [-6, -4.06], [6, -4.06]].forEach(([x, z]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.75, 0.2), dark); post.position.set(x, 1.5, z); post.castShadow = true; exterior.add(post);
  });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.18, 0.1), dark); beam.position.set(0, 2.68, 4.06); exterior.add(beam);
  const beamN = beam.clone(); beamN.position.z = -4.06; exterior.add(beamN);
  // 南面の格子窓2つ
  [1.2, 5.3].forEach(x => {
    const f = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.2, 0.06), dark); f.position.set(x, 1.6, 4.11); exterior.add(f);
    const s = new THREE.Mesh(new THREE.BoxGeometry(1.14, 1.04, 0.05), shojiMat); s.position.set(x, 1.6, 4.1); exterior.add(s);
    [-0.28, 0.28].forEach(dx => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.04, 0.06), dark); b.position.set(x + dx, 1.6, 4.15); exterior.add(b); });
  });
  // 井戸 (庭)
  const well = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8d8d84, roughness: 1 });
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.7, 10, 1, true), stoneMat); ring.position.y = 0.35; ring.castShadow = true; well.add(ring);
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.52, 12), new THREE.MeshStandardMaterial({ color: 0x1d3442, roughness: .15 }));
  water.rotation.x = -Math.PI / 2; water.position.y = 0.45; well.add(water);
  [-0.6, 0.6].forEach(dz => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.5, 0.1), dark); p.position.set(0, 0.75, dz); well.add(p); });
  const wRoof = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.07, 1.6), tileRoof); wRoof.position.y = 1.6; wRoof.rotation.x = 0.18; well.add(wRoof);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.24, 8), dark); bucket.position.set(0.1, 0.85, 0); well.add(bucket);
  well.position.set(8.5, 0, 4.5); g.add(well); colliders.push({ minX: 7.9, maxX: 9.1, minZ: 3.9, maxZ: 5.1 });
  // 大きなクスノキ + ブランコ + どんぐり
  const bigTree = new THREE.Group();
  const bTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.05, 5.6, 9), new THREE.MeshStandardMaterial({ color: 0x5a4028, roughness: 1 })); bTrunk.position.y = 2.8; bTrunk.castShadow = true; bigTree.add(bTrunk);
  const bigLeaf = new THREE.MeshStandardMaterial({ color: 0x3f7031, roughness: 1 });
  [[0, 7.6, 0, 4.3], [2.2, 6.6, 0.8, 3.1], [-2.3, 6.9, -0.6, 3.2], [0.3, 6.3, -2.1, 2.7], [-0.8, 8.6, 1.2, 3]].forEach(([x, y, z, r]) => {
    const c = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), bigLeaf); c.position.set(x, y, z); c.castShadow = true; bigTree.add(c);
  });
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.4, 6), dark); rope.position.set(2.6, 5.2, 0.8); bigTree.add(rope);
  const swingSeat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.28), dark); swingSeat.position.set(2.6, 4, 0.8); bigTree.add(swingSeat);
  bigTree.position.set(-8.5, 0, -7.5); g.add(bigTree);
  colliders.push({ minX: -9.3, maxX: -7.7, minZ: -8.3, maxZ: -6.7 });
  const acornMat = new THREE.MeshStandardMaterial({ color: 0x7a4a22, roughness: .8 });
  for (let i = 0; i < 12; i++) { const a = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), acornMat); a.position.set(-8.5 + Math.sin(i * 2.7) * (1 + (i % 3)), 0.05, -7.5 + Math.cos(i * 2.7) * (1 + (i % 4) * .6)); g.add(a); }
  // 家庭菜園
  const soil = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 2.2), new THREE.MeshStandardMaterial({ color: 0xb59a80, roughness: 1, map: surfaceTexture('soil', 2, 1) }));
  soil.position.set(8, 0.09, -5); soil.receiveShadow = true; g.add(soil);
  for (let rI = 0; rI < 3; rI++) for (let i = 0; i < 5; i++) {
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 5), bigLeaf); sp.scale.y = 0.8;
    sp.position.set(6.7 + i * 0.65, 0.3, -5.7 + rI * 0.7); g.add(sp);
  }
  // すすわたり風の小さい黒い子たち (浴室の隅と縁側の下)
  const susuwatari = new THREE.Group(); susuwatari.name = 'susuwatari';
  const sootMat = new THREE.MeshStandardMaterial({ color: 0x14100e, roughness: 1 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const spots: [number, number, number][] = [[5.2, 0.35, -2.2], [4.4, 0.35, -3.5], [5.6, 0.35, -3.4], [-2, 0.1, 5.1], [-3.4, 0.1, 5.15], [-0.6, 0.1, 5.05], [5.5, 0.35, -1.6], [-4.2, 0.1, 5.2]];
  spots.forEach(([x, y, z], i) => {
    const s = new THREE.Group();
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 7), sootMat); s.add(b);
    [-0.045, 0.045].forEach(dx => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 5), eyeMat); e.position.set(dx, 0.03, 0.095); s.add(e); });
    s.position.set(x, y, z); s.userData.home = new THREE.Vector3(x, y, z); s.userData.phase = i * 1.3;
    susuwatari.add(s);
  });
  g.add(susuwatari);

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
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0xb9c4a4, roughness: 1, map: surfaceTexture('grass', 34, 34) }));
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
  // ---- 0.10: 草壁家シェル (public/models/kusakabe.glb) 実測の当たり判定 ----
  // GLB を gltf-transform で読み、歩行帯域 (y 0.25..2.45) の三角形を 0.1m グリッドへ
  // 投影して支配的な壁面ラインを抽出した (括弧内は実測の壁厚範囲)。座標は焼き込み済み
  // ゲーム座標。共有コライダ (間仕切り・設備・庭) はそのまま使い、外壁ぶんだけ差し替える。
  const shellColliders: Collider[] = [
    // 主棟・北壁 z≈-5.05 (実測 -5.15..-4.95)。北棟(C棟)への開口部は柱のみで壁がないため全幅を塞ぐ
    { minX: -5.55, maxX: 5.5, minZ: -5.15, maxZ: -4.95 },
    // 主棟・西壁 x≈-5.55 (実測 -5.65..-5.45)
    { minX: -5.65, maxX: -5.45, minZ: -5.05, maxZ: 0.55 },
    // 主棟・東壁 x≈5.4 (実測 5.25..5.55)
    { minX: 5.25, maxX: 5.55, minZ: -5.05, maxZ: 0.55 },
    // 南端 z≈4.0 (実測 3.9..4.1。別棟南壁と一致する区間含む)。玄関開口 x 3.4..4.4
    { minX: -5.55, maxX: 3.4, minZ: 3.9, maxZ: 4.1 },
    { minX: 4.4, maxX: 5.5, minZ: 3.9, maxZ: 4.1 },
    // 主棟・南ガラス面 z≈0.55 (実測 0.45..0.65)。台所流し台 (x 3.7..5.5, z 0.15..0.75) が
    // 玄関軸上に重なるため、開口はその西隣 x 2.2..3.2 にずらす (玄関→室内の動線は維持)
    { minX: -5.45, maxX: 2.2, minZ: 0.45, maxZ: 0.65 },
    { minX: 3.2, maxX: 5.5, minZ: 0.45, maxZ: 0.65 },
    // 洋館棟・西壁 x≈-4.7 (実測 -4.78..-4.58)
    { minX: -4.8, maxX: -4.55, minZ: -0.7, maxZ: 3.95 },
    // 洋館棟・東壁 x≈-0.95 (実測 -1.15..-0.5)。書斎への入口として z 2.05..2.95 (0.9m) を開口。
    // 北端はガラス面 (z 0.45..0.65) の北側までで止める: ここを塞ぐと和室ドア (間仕切り x=-1.5,
    // 開口 z -0.8..0.2) への動線が 0.55m 幅の行き止まりに潰れ、和室に入れなくなるため。
    // ガラス帯域と重なる z 0.45..0.65 はガラス面コライダ側で塞がっている
    { minX: -1.1, maxX: -0.8, minZ: 0.65, maxZ: 2.05 },
    { minX: -1.1, maxX: -0.8, minZ: 2.95, maxZ: 3.95 },
    // 北棟 (C棟) 外壁: 内部は非プレイ領域。庭側からのすり抜け防止のみ
    { minX: -5.0, maxX: -4.6, minZ: -10.5, maxZ: -4.9 },   // 西壁 x≈-4.8
    { minX: -4.9, maxX: 1.8, minZ: -10.7, maxZ: -10.3 },  // 北壁 z≈-10.5
    { minX: 1.35, maxX: 2.0, minZ: -10.5, maxZ: -4.9 },   // 東側 x≈1.65
    // 北東の小屋状構造 (柱+屋根、実測 x 3.25..5.25 / z -10.75..-7.75)。屋根が頭の高さのため丸ごと塞ぐ
    { minX: 3.2, maxX: 5.3, minZ: -10.8, maxZ: -7.7 },
  ];
  const collidersModel: Collider[] = [...colliders.filter(c => !outerOld.includes(c)), ...shellColliders];
  return { group: g, colliders, collidersModel, floorMesh: floor, tatamiGroup, wallMaterial, floorMaterial, debris, lampLights, susuwatari, roofMaterial: tileRoof, extMaterial: extMat, exterior };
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
