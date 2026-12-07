# クレジット / 素材出典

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

3Dモデル（家・家具・舞台）は全てコード生成の自作です。外部の3Dモデル素材は現在未使用です。

## 実データ (0.05)

| データ | 用途 | ライセンス |
|---|---|---|
| OpenStreetMap (二宮駅〜ラディアン周辺の建物・道路・鉄道) | 実在建物の配置・道路描画 | ODbL 1.0 — https://www.openstreetmap.org/copyright |
| 国土地理院 数値標高モデル (dem5a/dem5b/dem) | 地形 | 国土地理院コンテンツ利用規約 — https://maps.gsi.go.jp/development/ichiran.html |

取得日: 2026-12-07。取得スクリプトは `scripts/import-geodata.mjs`（再実行で更新可能）。
