// 外部CC0素材: Poly Haven の PBRテクスチャをランタイム取得 (CORS: * を確認済み, 2026-12-07)。
// 取得失敗時は同梱の手続きテクスチャのまま動く。出典は CREDITS.md に記載。
import * as THREE from 'three';

const BASE = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k';
export interface PBRSet { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture }

export function loadPBRSet(id: string, rx: number, ry: number): Promise<PBRSet> {
  const loader = new THREE.TextureLoader(); loader.setCrossOrigin('anonymous');
  const one = (suffix: string, srgb: boolean) => new Promise<THREE.Texture>((res, rej) => {
    loader.load(`${BASE}/${id}/${id}_${suffix}_1k.jpg`, t => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
      t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      res(t);
    }, undefined, rej);
  });
  return Promise.all([one('diff', true), one('nor_gl', false), one('rough', false)])
    .then(([map, normalMap, roughnessMap]) => ({ map, normalMap, roughnessMap }));
}

export function applyPBR(mat: THREE.MeshStandardMaterial, set: PBRSet, keepColor = false) {
  mat.map = set.map; mat.normalMap = set.normalMap; mat.roughnessMap = set.roughnessMap;
  mat.normalScale = new THREE.Vector2(0.7, 0.7);
  if (!keepColor) mat.color.setHex(0xffffff);
  mat.needsUpdate = true;
}
