// 草壁家モデル (scourdx, CC BY 4.0) の読み込み — 0.08
// 元モデル: Sketchfab "Kusakabe House (My Neighbor Totoro)" by scourdx (CC BY 4.0)
//   https://sketchfab.com/3d-models/kusakabe-house-my-neighbor-totoro-1a3f26eb5ec64314a821ecee73f90613
// ユーザーが正規にダウンロードして提供した FBX を glTF 化し、gltf-transform で軽量化した
// (3.56M tris → 278k tris, テクスチャは FBX 変換時に失われたため Revit ファミリ名から
//  頂点カラーで着色)。配置は最適化時にゲーム座標へ焼き込み済み:
//   壁の x 中心 → 0 / 1階床上面 y=0.38 → 0.15 / 南面の壁 z=-1.8 → +4.0 (手続き側の南壁と一致)
// 当たり判定は従来どおり house.ts のコライダを使う (モデルからは生成しない)。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** base64 文字列を Uint8Array にデコードする (大きい文字列でも安全な分割処理)。 */
function decodeBase64(b64: string): Uint8Array {
  const SLICE = 4_000_000; // 4 の倍数で切る
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (let i = 0; i < b64.length; i += SLICE) {
    const bin = atob(b64.slice(i, i + SLICE));
    const u8 = new Uint8Array(bin.length);
    for (let j = 0; j < bin.length; j++) u8[j] = bin.charCodeAt(j);
    chunks.push(u8);
    total += u8.length;
  }
  const merged = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { merged.set(c, off); off += c.length; }
  return merged;
}

/**
 * モデルを非同期で読み込む。失敗時は null (ゲームは手続きハウスのまま継続)。
 * 公開サイトではバイナリを直接置けないため、base64 分割ファイル
 * (models/kusakabe.parts + kusakabe.glb.b64.partNN) から復元する経路を優先し、
 * ローカル等で kusakabe.glb が直接ある場合はそちらを使う。
 */
export async function loadModelHouse(): Promise<THREE.Group | null> {
  const loader = new GLTFLoader();
  try {
    // 1) base64 分割経路 (公開サイト用)
    const partsRes = await fetch('models/kusakabe.parts');
    if (partsRes.ok) {
      const count = parseInt((await partsRes.text()).trim(), 10);
      if (Number.isFinite(count) && count > 0) {
        const texts = await Promise.all(
          Array.from({ length: count }, (_, i) =>
            fetch(`models/kusakabe.glb.b64.part${String(i).padStart(2, '0')}`).then(r => {
              if (!r.ok) throw new Error('part fetch failed');
              return r.text();
            }),
          ),
        );
        const bytes = decodeBase64(texts.join(''));
        const gltf = await loader.parseAsync(bytes.buffer as ArrayBuffer, '');
        return finish(gltf.scene);
      }
    }
    throw new Error('no parts');
  } catch {
    try {
      // 2) 直接 GLB 経路 (ローカル用フォールバック)
      const gltf = await loader.loadAsync('models/kusakabe.glb'); // geo.ts と同じ相対パス方式
      return finish(gltf.scene);
    } catch {
      return null;
    }
  }
}

function finish(g: THREE.Group): THREE.Group {
    g.name = 'kusakabe-house';
    g.traverse(o => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      // COLOR_0 を持つジオメトリだけ頂点カラーを有効化 (ガラスは COLOR_0 なし)
      if (mesh.geometry.getAttribute('color')) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach(m => { (m as THREE.MeshStandardMaterial).vertexColors = true; m.needsUpdate = true; });
      }
    });
    return g;
}
