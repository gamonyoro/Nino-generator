# クレジット / 素材出典

## 外部3Dモデル (CC BY 4.0) — 0.08

| 素材 | 用途 | ライセンス |
|---|---|---|
| "Kusakabe House (My Neighbor Totoro)" by **scourdx** — https://sketchfab.com/3d-models/kusakabe-house-my-neighbor-totoro-1a3f26eb5ec64314a821ecee73f90613 | 家の外観モデル (`public/models/kusakabe.glb`) | CC BY 4.0 — https://creativecommons.org/licenses/by/4.0/ |

- ユーザーが正規にダウンロードして提供したファイル（Sketchfab 配布の FBX ソース）を使用。
- 加工内容: FBX→glTF 変換、不要要素（池・地形・注記・微細な小物類）の除去、ポリゴン削減（約356万 → 約27.8万 tris）、テクスチャは変換時に失われたため Revit ファミリ名に基づく頂点カラーで着色、ゲーム座標への配置焼き込み。
- 0.09 加工: 内装（間仕切り・建具・畳・床・家具・設備類）を全て除去し外観シェルのみに再生成（約23.5万 tris、約7.6MB）。室内はゲーム側の手続き生成のみを使用。
- 本作はスタジオジブリのファンメイドモデルであり、ジブリ公式とは関係ありません。

## 外部素材 (CC0)

以下のテクスチャは [Poly Haven](https://polyhaven.com/) から実行時に取得しています（CC0 ライセンス、帰属任意ですが感謝を込めて記載）。取得できない環境では同梱の手続きテクスチャに自動でフォールバックします。

| 素材 | 用途 | URL |
|---|---|---|
| wood_floor_deck | 床（フローリング）の PBR (diff/normal/rough) 1k | https://polyhaven.com/a/wood_floor_deck |
| clay_roof_tiles | 屋根瓦の PBR 1k | https://polyhaven.com/a/clay_roof_tiles |
| painted_plaster_wall | 壁（漆喰）の PBR 1k | https://polyhaven.com/a/painted_plaster_wall |

取得日: 2026-12-07（ランタイム取得方式のため、バージョンは Poly Haven 側の最新）

## 自作プロジェクトからの移植

- NINOMIYA-RUSH（gamonyoro / ユーザー自身の作品）: sky, materials, compressed-texture, simulation の描画設定を `src/engine/` に移植。詳細は `docs/EXISTING_REUSE.md`。

## ライブラリ

- three.js (MIT) — https://threejs.org/
- Vite / Vitest / Playwright (MIT / Apache-2.0)

## それ以外

家の外観は上記の外部モデル（scourdx, CC BY 4.0）を使用。家具・舞台・庭の小物など、それ以外の3D形状は全てコード生成の自作です。

## 実データ (0.05)

| データ | 用途 | ライセンス |
|---|---|---|
| OpenStreetMap (二宮駅〜ラディアン周辺の建物・道路・鉄道) | 実在建物の配置・道路描画 | ODbL 1.0 — https://www.openstreetmap.org/copyright |
| 国土地理院 数値標高モデル (dem5a/dem5b/dem) | 地形 | 国土地理院コンテンツ利用規約 — https://maps.gsi.go.jp/development/ichiran.html |

取得日: 2026-12-07。取得スクリプトは `scripts/import-geodata.mjs`（再実行で更新可能）。
