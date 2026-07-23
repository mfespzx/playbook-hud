# Playbook HUD

業務手順・報告文・日報・コマンドなどを、カテゴリ別に登録・参照できるElectron製デスクトップアプリケーションです。

必要な手順やコマンドを素早く確認・コピーできるよう、デスクトップ上へ常駐させやすい透過HUD形式のUIを採用しています。

## Features

- 業務手順やメモのカテゴリ別管理
- テキストブロック／コマンドブロックの登録・編集
- コマンドの一行コピー
- タイトルと全ブロック内容の一括コピー
- テキスト内URLの自動リンク化
- JSONファイルによるローカルデータ保存
- マウス位置に応じた一覧の自動スクロール
- 透過・フレームレスウィンドウ
- 表示内容に応じたコンパクト／拡張表示の切り替え
- Windows／macOS向けビルド

## Screenshots

<!-- 公開時にスクリーンショットを追加してください -->

![Playbook HUD](docs/images/playbook-hud.png)

## Use Cases

以下のような、繰り返し参照する情報の管理を想定しています。

- サーバ接続やデプロイ手順
- SQLやShellコマンド
- 調査・確認手順
- 定型報告文
- 日報のテンプレート
- 作業時の注意事項
- 各種URLや参照先

## Technology Stack

- Electron 37
- JavaScript
- Node.js
- HTML
- CSS
- JSON
- electron-builder

## Architecture

ElectronのMain Process、Preload Script、Renderer Processを分離して実装しています。

```text
src/
├── main.js
├── preload.js
├── renderer.js
├── index.html
└── styles.css
