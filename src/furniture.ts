import * as THREE from 'three';
import { surfaceTexture } from './engine/textures';

const M = {
  wood: new THREE.MeshStandardMaterial({ color: 0xb08a5a, roughness: .8, map: surfaceTexture('wood', 1, 1) }),
  darkWood: new THREE.MeshStandardMaterial({ color: 0x6e4a2c, roughness: .85, map: surfaceTexture('wood', 1, 1) }),
  fabricRed: new THREE.MeshStandardMaterial({ color: 0xa63d40, roughness: .95 }),
  fabricBlue: new THREE.MeshStandardMaterial({ color: 0x3d5a80, roughness: .95 }),
  fabricGreen: new THREE.MeshStandardMaterial({ color: 0x52796f, roughness: .95 }),
  white: new THREE.MeshStandardMaterial({ color: 0xf2ede4, roughness: .9 }),
  black: new THREE.MeshStandardMaterial({ color: 0x222222, roughness: .6, metalness: .3 }),
  tatami: new THREE.MeshStandardMaterial({ color: 0xc2b280, roughness: 1, map: surfaceTexture('tatami', 1, 1) }),
  ceramic: new THREE.MeshStandardMaterial({ color: 0xdde6ea, roughness: .35 }),
  warmLight: new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb45e, emissiveIntensity: 1.6 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x4a7c3a, roughness: 1 }),
  paper: new THREE.MeshStandardMaterial({ color: 0xfff6dd, roughness: .9, emissive: 0xffdf9e, emissiveIntensity: .35 }),
};
function box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const ms = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); ms.position.set(x, y, z);
  ms.castShadow = true; ms.receiveShadow = true; return ms;
}
function cyl(rt: number, rb: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const ms = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 12), m); ms.position.set(x, y, z);
  ms.castShadow = true; ms.receiveShadow = true; return ms;
}
export interface CatalogItem { id: string; name: string; icon: string; build: () => THREE.Group }
function group(...children: THREE.Object3D[]): THREE.Group { const g = new THREE.Group(); children.forEach(c => g.add(c)); return g; }

export const CATALOG: CatalogItem[] = [
  { id: 'table', name: 'テーブル', icon: '🪑', build: () => group(box(1.2, .06, .8, M.wood, 0, .72, 0), box(.07, .72, .07, M.darkWood, -.52, .36, -.32), box(.07, .72, .07, M.darkWood, .52, .36, -.32), box(.07, .72, .07, M.darkWood, -.52, .36, .32), box(.07, .72, .07, M.darkWood, .52, .36, .32)) },
  { id: 'kotatsu', name: 'こたつ', icon: '🔶', build: () => group(box(1.1, .08, 1.1, M.wood, 0, .38, 0), box(1.3, .22, 1.3, M.fabricRed, 0, .2, 0), box(.08, .3, .08, M.darkWood, -.45, .15, -.45), box(.08, .3, .08, M.darkWood, .45, .15, .45)) },
  { id: 'chair', name: '椅子', icon: '💺', build: () => group(box(.45, .05, .45, M.wood, 0, .45, 0), box(.45, .55, .05, M.wood, 0, .75, -.2), box(.05, .45, .05, M.darkWood, -.18, .22, -.18), box(.05, .45, .05, M.darkWood, .18, .22, .18)) },
  { id: 'zabuton', name: '座布団', icon: '🟧', build: () => group(box(.55, .07, .55, M.fabricBlue, 0, .04, 0)) },
  { id: 'bookshelf', name: '本棚', icon: '📚', build: () => { const g = group(box(.9, 1.8, .3, M.wood, 0, .9, 0)); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.add(box(.16, .28, .2, [M.fabricRed, M.fabricBlue, M.fabricGreen, M.white][(i + j) % 4], -.3 + j * .2, .28 + i * .42, .02)); return g; } },
  { id: 'lamp', name: '行灯ランプ', icon: '🏮', build: () => { const g = group(cyl(.16, .2, .06, M.darkWood, 0, .03, 0), box(.34, .5, .34, M.paper, 0, .34, 0)); const l = new THREE.PointLight(0xffc37a, 0, 6, 1.8); l.position.y = .4; l.name = 'lampLight'; g.add(l); return g; } },
  { id: 'futon', name: '布団', icon: '🛏', build: () => group(box(1, .12, 2, M.white, 0, .06, 0), box(1.02, .08, 1.2, M.fabricBlue, 0, .13, .3), box(.55, .1, .35, M.white, 0, .14, -.75)) },
  { id: 'tvstand', name: 'テレビ台', icon: '📺', build: () => group(box(1.4, .35, .4, M.darkWood, 0, .18, 0), box(1.15, .68, .05, M.black, 0, .72, 0)) },
  { id: 'plant', name: '観葉植物', icon: '🪴', build: () => { const g = group(cyl(.18, .14, .3, M.fabricRed, 0, .15, 0), cyl(.03, .03, .5, M.darkWood, 0, .5, 0)); for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), M.leaf); s.position.set(Math.sin(i * 2.2) * .18, .85 + (i % 2) * .15, Math.cos(i * 2.2) * .18); s.castShadow = true; g.add(s); } return g; } },
  { id: 'storage', name: '収納箱', icon: '📦', build: () => group(box(.7, .5, .5, M.wood, 0, .25, 0), box(.74, .07, .54, M.darkWood, 0, .53, 0)) },
  { id: 'bathstool', name: '風呂椅子', icon: '🪣', build: () => group(box(.35, .25, .3, M.ceramic, 0, .13, 0)) },
  { id: 'poster', name: 'ポスター', icon: '🖼', build: () => { const g = group(box(.72, .92, .04, M.darkWood, 0, .9, 0)); const p = box(.62, .82, .05, M.white, 0, .9, 0); p.name = 'posterSurface'; g.add(p); return g; } },
  { id: 'sofa', name: 'ソファ', icon: '🛋', build: () => group(box(1.7, .4, .75, M.fabricGreen, 0, .3, 0), box(1.7, .55, .18, M.fabricGreen, 0, .65, -.3), box(.18, .25, .75, M.fabricGreen, -.78, .55, 0), box(.18, .25, .75, M.fabricGreen, .78, .55, 0)) },
  { id: 'kitchenCounter', name: '調理台', icon: '🍳', build: () => group(box(1.5, .85, .6, M.ceramic, 0, .43, 0), box(1.54, .05, .64, M.black, 0, .88, 0)) },
];
export const catalogById = (id: string) => CATALOG.find(c => c.id === id);
