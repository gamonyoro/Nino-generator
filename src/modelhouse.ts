// 草壁家モデル (scourdx, CC BY 4.0) の読み込み — 0.09
// 元モデル: Sketchfab "Kusakabe House (My Neighbor Totoro)" by scourdx (CC BY 4.0)
//   https://sketchfab.com/3d-models/kusakabe-house-my-neighbor-totoro-1a3f26eb5ec64314a821ecee73f90613
// ユーザーが正規にダウンロードして提供した FBX を glTF 化し、gltf-transform で軽量化。
// 0.09: モデルは「外観シェルのみ」に再生成 (約356万 tris → 約23.5万 tris)。
//   間仕切り・建具・畳・床・家具・設備などの内装は全て除去し、外壁・屋根・外装窓だけを残した。
//   内装と当たり判定は従来どおり house.ts の手続き生成のみを使う。
//   テクスチャは FBX 変換時に失われたため Revit ファミリ名から頂点カラーで着色。
// 配置は最適化時にゲーム座標へ焼き込み済み:
//   壁の x 中心 → 0 / 1階床上面 y=0.38 → 0.15 / 南面の壁 z=-1.8 → +4.0 (手続き側の南壁と一致)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** モデルを非同期で読み込む。失敗時は null (ゲームは手続きハウスのまま継続)。 */
export async function loadModelHouse(): Promise<THREE.Group | null> {
  try {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync('models/kusakabe.glb'); // geo.ts と同じ相対パス方式
    const g = gltf.scene;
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
  } catch {
    return null;
  }
}
