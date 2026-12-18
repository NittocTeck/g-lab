# G-Lab

[正式設計書・開発引き継ぎ](DESIGN.md)

G検定の入門用に、読む・解く・試すを端末内で行う日本語PWAです。React、TypeScript、Vite、Tailwind CSS、vite-plugin-pwa、IndexedDBを使っています。外部API、課金、ログインはありません。教材は独自の入門サンプルで、公式問題や試験範囲全体の代替教材ではありません。生成AIチャットは未実装です。

## 動かす

Node.js 22.12以降（確認環境は24系）とnpmを用意し、プロジェクト内で実行します。

```sh
npm ci
npm run dev
```

開発中は更新を妨げないようService Workerを無効にしています。PWAを試すときは次の手順で起動し、表示されるlocalhostのURLを開きます。

```sh
npm run build
npm run preview
```

## インストールとオフライン確認

1. 初回はオンラインで開き、歯車の「設定」で「オフライン学習」が「準備完了」と表示されるのを待ちます。
2. 対応ブラウザでホーム画面に追加します。iPhoneではSafariの共有メニュー、AndroidではChromeのメニューなどから操作できます。
3. 第1章の確認問題に解答してホームに戻り、通信を切って再読み込みします。章の進み具合、解答数、正答率が維持されることを確認します。

静的配信には dist フォルダの内容をHTTPSでホストします。サブディレクトリにも置けるよう相対パスとハッシュルーティングを使用しています。スマホからPCのLAN内アドレスに通常のHTTPで接続した場合、Service Workerは動きません。

## 学習記録

- 章末のいずれかのボタンで修了、各解答の選択時に正誤を記録します。やり直しも累計に含みます。途中の問題番号は再読み込みでリセットされます。
- 章の修了か問題への解答があった日を、ローカル日付で記録します。今日まだ学習していなければ、昨日までの連続日数を表示します。
- 保存先は同じ端末・ブラウザ・オリジン内のIndexedDBです。サイトデータの消去やブラウザによる削除で記録が失われます。同期やバックアップはありません。

## コードを読む

- src/main.tsx でナビゲーション、src/Dashboard.tsx でホームと学習記録を組み立てます。
- src/course.ts に全8章の教材、用語、四択問題16問があります。章の位置を記録のキーとしているため、既存章の並べ替えにはデータ移行が必要です。
- src/Learning.tsx の Lab 関数は、入力を2と1に固定し、重みとしきい値で判定がどう変わるかを示す実験です。モデルの訓練は行いません。
- src/progress.ts が記録を集計し、IndexedDBに保存します。
- vite.config.ts にマニフェストと事前キャッシュ、src/Preferences.tsx にインストールと更新の処理があります。

## テスト

npm test で型チェック、本番ビルド、PlaywrightによるChromiumテストを実行します。Chromiumは /usr/bin/chromium を自動検出します。別の場所にある場合は環境変数 CHROMIUM_PATH に実行ファイルのパスを指定してください。Playwright用のブラウザを使う場合は npx playwright-core install chromium で導入できます。

## GitHub Pages
公開先の Settings → Pages → Build and deployment → Source を GitHub Actions に設定します。
main への push で .github/workflows/pages.yml が dist のみを配信します。
初回の設定が後になった場合、Actions → Publish G-Lab → Run workflow から再実行できます。
オンラインでページを再読み込みすると新版を確認して自動反映します。オフラインでは取得済みの版を使います。
配信元が変わると端末の学習記録は引き継がれません。
