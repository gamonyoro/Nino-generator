# EXISTING_REUSE — 既存リポジトリ調査報告

- 対象: https://github.com/kaonyoro67/NINOMIYA-RUSH
- 調査日: 2026-12-06
- 結論（先に）: **実コードは未確認。直接調査できなかったため、依存・設定・モジュール中身は断定しない。** 下記の「仕様書由来」は過去確認の伝聞であり、実物検証ではない。

## 1. 調査結果：アクセス不可

| 方法 | 結果 |
|---|---|
| `git clone https://github.com/kaonyoro67/NINOMIYA-RUSH /tmp/ninomiya-rush-inspect` | 失敗。`could not read Username`（未認証では取得不可） |
| 未認証 GitHub API / Web | `404 Not Found`。公開リポジトリではない（または存在しない）扱い |
| GitHub コネクタ（アカウント `kaonyoro67`、接続済み） | `get_file_contents` / `list_branches` / `list_commits` すべて対象リポジトリで 404。`search_repositories` でも 0 件。同アカウントの公開リポジトリ数 0 |
| SSH clone | プロキシ経由で接続リセット、利用不可 |

推定原因: プライベートリポジトリで、Muse GitHub App のインストール対象にこのリポジトリが選択されていない。OAuth 接続自体は正常。

→ 復旧方法（いずれか）: ① GitHub App の対象に `NINOMIYA-RUSH` を追加選択、② リポジトリを公開、③ ZIP / ローカル clone をワークスペースへ提供。復旧後に本ファイルを実物ベースで差し替えること。

## 2. package.json / Vite / base path — 未確認

- 依存（three の版含む）、`scripts`（dev/build/test 等）、`vite.config.*` の有無・内容、`base`（GitHub Pages 用相対パスか `/NINOMIYA-RUSH/` か）はいずれも**未確認**。推測で書かない。
- 復旧後の確認項目: `package.json`, `package-lock.json`, `vite.config.*`, `tsconfig*.json`, `index.html`。

## 3. 再利用可能モジュール — 仕様書由来の候補のみ

出典: `REBUILD_NINOMIYA_SPEC.md` §11.1 / `REBUILD_NINOMIYA_PROMPT.md`（過去の会話で確認されたと記載）。**関数名・API・行数は未確認。**

| 候補ファイル | 期待される再利用価値（伝聞） | 新規プロジェクトでの扱い |
|---|---|---|
| `src/main.ts` | 起動、ループ、視点切替の起点 | 構造参考。室内一人称向けに再設計前提 |
| `src/world.ts` | 地形・建物・道路生成 | 背景生成のみ流用候補。室内・家具編集とは分離 |
| `src/geo.ts` | 経緯度→ローカル座標（X東、-Z北規約と記載） | GIS 拡張時に最優先で移植候補。原点・標高基準を再確認 |
| `src/geometry.ts` | ジオメトリ生成補助 | 汎用部は流用しやすい想定 |
| `src/materials.ts` | 材質定義 | 壁紙・床の切替設計の参考候補 |
| `src/sky.ts` | 空・昼夜表現 | 昼夜切替に流用候補 |
| `src/simulation.ts` | 走行シミュレーション | 走行用ルート制約・固定カメラは室内向けに不適合の可能性（仕様書指摘）。原則流用しない |
| `scripts/import-geodata.mjs` | GIS importer | P0 では使わない。§7 の GIS 段階で再評価 |
| `public/data/geodata.json` | 当時 `{"buildings":[],"roads":[],"dem":null,"sources":[]}`（空） | 実データ取得済みとは見なさない |

タッチ操作・カメラ・衝突・品質設定についても、仕様書に「実装済み」とあるのみで、実装方式（Pointer Events / 仮想スティック、衝突は AABB / レイ等、品質は DPR・影切替等）は未確認。

## 4. テスト / GitHub Pages workflow — 未確認

- Playwright テストと `.github/workflows/pages.yml` が存在すると仕様書に記載があるが、テスト内容・件数・workflow のトリガー/ビルド手順は未確認。
- 復旧後の確認項目: `tests/` または `e2e/`, `playwright.config.*`, `.github/workflows/pages.yml`。

## 5. ライセンス — 未確認（重要）

- `LICENSE` ファイルの有無・種類は未確認。自作リポジトリでも、公開・再配布・外部素材混在の条件は断定できない。
- 確認できるまでは、コードを新規プロジェクトへコピーしない。パターン・設計の参考に留め、必要なら自前で再実装する。リポジトリ内の外部素材のライセンスも個別確認が必要。

## 6. 推奨アクション

1. アクセス復旧（上記 §1）が最速の流用ルート。復旧すれば依存固定のままモジュール単位で移植できる。
2. 復旧を待って MVP を止めない: Three.js + TypeScript + Vite の標準構成で新規実装を進め、後から `geo.ts` 相当・`sky.ts` 相当などを差し替え可能に分離しておく（仕様書 §12 のモジュール分離方針どおり）。
3. 復旧後に再調査する項目: §2・§4 の実ファイル、§3 各モジュールの公開関数、§5 ライセンス、`docs/geography.md`、`README.md`。

---
※ 本調査では既存リポジトリのコードは変更していない。新規プロジェクト本体（`src/` 等）も編集していない。

## 追記: アクセス回復後の実確認 (2026-12-06 19:24)

GitHub App の対象に NINOMIYA-RUSH が追加され、実コードが読めるようになった。以下は推測ではなく実確認:

- `package.json`: name `ninomiya-rush` v0.1.0。scripts は `dev` (vite --host), `build` (tsc --noEmit && vite build), `preview`, `test` (playwright test), `geo` (node scripts/import-geodata.mjs)。依存は three ^0.187.0 と @fontsource 系フォント3種、devDeps に @playwright/test ^1.65.2 等。Node 24 前提 (README)。
- `src/` に `geo.ts` (1,797 bytes), `compressed-texture.ts` (2,150 bytes) の存在を確認 (一覧は取得時点で一部のみ確認)。
- `docs/geography.md` (6,954 bytes) が存在。
- `.github/workflows/pages.yml`: push/PR/workflow_dispatch で build→Playwright→Pages artifact、main への push 時のみ deploy ジョブ。RE:BUILD 側 workflow の参考になる。
- `LICENSE` ファイルは見当たらなかった (404)。ただしユーザー自身のリポジトリであり流用は本人の指示に基づく。

次のアクション: geo.ts / compressed-texture.ts / sky・materials 相当ファイルの中身を読み、RE:BUILD の GIS 拡張 (0.04) とテクスチャ圧縮に移植する。MVP 本体は既に自前実装で動作中のため、移植は差し替え可能な部分から行う。
