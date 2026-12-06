# RSS

自分ひとりのための RSS リーダーです。Cloudflare Workers の上で動き、自分の Cloudflare アカウントにデプロイして使います。記事の本文を取り込んで読みやすく表示し、翻訳・要約・チャット・おすすめといった AI 機能を、自分の API キーで動かします。

https://github.com/user-attachments/assets/1e25b563-96bb-49c6-a314-d5bd82051d96

## できること

### 集める

- RSS / Atom / JSON Feed の購読。サイトの URL からフィードを探して追加できます
- フォルダ分け、並べ替え、フィードの一時停止
- OPML の取り込みと書き出し
- フィードごとの取得間隔。実績がたまると、更新頻度に合った間隔を提案します
- フィードの管理ページ（最新記事の日時、30 日間の記事数、開いた割合、取得エラー）
- 任意のページのクリップ（ブックマークレット）

### 読む

- 記事本文を取り込んで、広告やナビゲーションを除いたリーダー表示。コードはシンタックスハイライト付き
- 一覧のレイアウト 3 種（標準 / コンパクト / カード）、スクロールで既読
- お気に入り、あとで読む
- 本文まで含めた全文検索（日本語対応）
- ハイライトとコメント。選択した箇所にコメントを重ねていけます。一覧にも件数が出ます
- 別々のフィードに届いた同じ話題の記事をまとめて表示
- キーボードショートカット
- スマホでも同じように使えます（ホーム画面に追加可）

### AI

API キーを登録した機能だけが有効になります。キーがなくても、リーダーとしてはそのまま使えます。

- 翻訳（Google Cloud Translation、または AI）。フィードごとに自動翻訳
- 要約。フィードごとに自動要約
- すでに届いている記事も、フィード単位でまとめて翻訳・要約できます
- 記事についてのチャット、記事全体を横断するチャット（記事検索・ウェブ検索・フィードの追加や整理などのツール付き）
- おすすめ。読んだ記事から関心を推定し、新着から合いそうなものを選びます
- 毎日のダイジェスト
- 話題でのミュート（AI が判定）、語でのミュート
- AI 利用状況のダッシュボード（トークン数、用途ごとの内訳、推定コスト）

### 整える

- テーマ 19 種（それぞれライト / ダーク）、フォント 11 種
- 日本語 / 英語
- 記事の保存期間、1 日あたりの自動処理の上限、モデルの選択など、動作のほとんどを設定画面から変更できます

## 使い始める（自分でホスティングする）

自分の Cloudflare アカウントに、自分専用のコピーをデプロイします。所要時間は 15 分ほどです。

### 必要なもの

- [Cloudflare](https://dash.cloudflare.com/sign-up) のアカウント
  - Workers / D1 / R2 / Queues / Cron Triggers / Durable Objects を使います。R2 は、ダッシュボードで一度有効化（支払い方法の登録）が必要です
  - 料金と無料枠は Cloudflare の料金ページで確認してください
- [Node.js](https://nodejs.org/) 26 以上と [pnpm](https://pnpm.io/) 12 以上
- （任意）AI 機能を使う場合は、次のいずれかの API キー
  - `OPENAI_API_KEY`: チャット、要約、AI 翻訳、おすすめ、ダイジェスト、同じ話題の判定
  - `ANTHROPIC_API_KEY`: チャット、要約、AI 翻訳、おすすめ、ダイジェスト
  - `GOOGLE_TRANSLATE_API_KEY`: 翻訳（Google Cloud Translation）。ない場合は AI で翻訳します

### 1. コードを取得する

```sh
git clone https://github.com/gtnao/rss.git
cd rss
pnpm install
```

`pnpm install` の最後に、`wrangler.example.jsonc` から `wrangler.jsonc` が、`.dev.vars.example` から `.dev.vars` が作られます。どちらも自分の環境のためのファイルで、Git には含まれません。

### 2. Cloudflare にログインする

```sh
pnpm exec wrangler login
```

### 3. データの置き場所を作る

```sh
pnpm exec wrangler d1 create rss
pnpm exec wrangler r2 bucket create rss
pnpm exec wrangler queues create rss-feed-fetch
pnpm exec wrangler queues create rss-article-fetch
```

`wrangler d1 create` が表示する `database_id` を、`wrangler.jsonc` の `database_id` に書き込みます。

```jsonc
"d1_databases": [
  {
    "binding": "DB",
    "database_name": "rss",
    "database_id": "ここに書く"
  }
]
```

名前を `rss` 以外にしたい場合は、`wrangler.jsonc` の該当箇所も同じ名前に変えてください。

### 4. データベースを用意する

```sh
pnpm exec wrangler d1 migrations apply rss --remote
```

### 5. デプロイする

```sh
pnpm run deploy
```

表示される `https://rss.<あなたのサブドメイン>.workers.dev` がアプリの URL です。

この時点では、URL を開いても `403` が返るだけで、誰も中を見られません。このアプリ自体にはログイン機能がなく、代わりに [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/policies/access/) を通ってきたリクエストだけに応えます。どの Access を通すかを次の手順で教えるまで、アプリは閉じたままです（デプロイから保護までのあいだに開いてしまう瞬間がありません）。

### 6. Cloudflare Access で自分だけが開けるようにする

1. Cloudflare ダッシュボードで **Workers & Pages** → `rss` → **Settings** → **Domains & Routes** を開く
2. `workers.dev` の行で **Enable Cloudflare Access** を選ぶ
   - これで、あなたの Cloudflare アカウントのメンバーだけが開けるようになります。URL を開くと Cloudflare のログインを求められます
   - ほかの人にも開かせたい場合だけ、**Manage Cloudflare Access** から許可する相手を足します
3. 有効にしたときに表示される **Audience (AUD)** と **JWKs URL** を控える
4. `wrangler.jsonc` の `vars` に書き込む

   ```jsonc
   "vars": {
     // JWKs URL の https://<チーム名>.cloudflareaccess.com の部分
     "ACCESS_TEAM_DOMAIN": "https://<チーム名>.cloudflareaccess.com",
     // Audience (AUD)
     "ACCESS_AUD": "<AUD の値>"
   }
   ```

5. もう一度デプロイする

   ```sh
   pnpm run deploy
   ```

これで、URL を開いてログインするとアプリが表示されます。アプリは、リクエストに付いている Access の署名を、ここで書いたチームとアプリケーションのものかどうか毎回確かめます。`403` のままの場合は、2 つの値が合っているかを確認してください。独自ドメインを割り当てる場合は、そのドメインに作った Access アプリケーションの AUD を使います。

### 7. API キーを登録する（任意）

使いたいものだけ登録します。値は入力を求められたときに貼り付けます。

```sh
pnpm exec wrangler secret put OPENAI_API_KEY
pnpm exec wrangler secret put ANTHROPIC_API_KEY
pnpm exec wrangler secret put GOOGLE_TRANSLATE_API_KEY
```

どのキーが有効かは、アプリの **設定 → AI → サービスの状態** で確認できます。

### 8. 最初の設定

アプリを開いて **設定** から次を確認します。

- **一般**: 言語とタイムゾーン、テーマ、フォント
- **フィードと記事**: 取得間隔、ミュート、記事の保存期間
- **AI**: 使うモデル、自動翻訳・自動要約の 1 日あたりの上限、ダイジェスト
- **おすすめ**: 自分の関心を書いておくと、おすすめの判定に使われます

フィードはサイドバーの **＋** から追加します。ほかのリーダーから移る場合は、フィードの管理ページで OPML を取り込めます。

### 更新する

```sh
git pull
pnpm install
pnpm exec wrangler d1 migrations apply rss --remote
pnpm run deploy
```

`wrangler.example.jsonc` が変わっていた場合は、差分を自分の `wrangler.jsonc` に反映してください。

### 知っておくこと

- フィードの取得やおすすめの判定などの定期処理は 30 分ごとに動きます。この間隔は `wrangler.jsonc` の `triggers.crons` で決まります。変える場合は `src/domain/settings.ts` の `scheduleIntervalMinutes` も同じ値にしてください
- 同じ話題の判定は OpenAI の埋め込みを使うため、`OPENAI_API_KEY` があるときだけ動きます
- 推定コストは、設定画面の単価（初期値はこのアプリを書いた時点の公表価格）にトークン数を掛けた目安です。実際の請求は各サービスの画面で確認してください
- 全文検索に SQLite の FTS5 仮想テーブルを使っています。`wrangler d1 export` は仮想テーブルを含むデータベースを書き出せないため、バックアップには D1 の Time Travel を使ってください

## 開発する

### 準備

```sh
pnpm install
pnpm exec wrangler d1 migrations apply rss --local
pnpm run dev
```

http://localhost:5173 で開きます。データベース・ストレージ・キューはすべて手元で再現され、Cloudflare のアカウントは要りません。手元では Access の確認は行いません。AI 機能を試す場合は `.dev.vars` にキーを書きます。

定期処理は、開発サーバーが動いている状態で次のようにして動かします。

```sh
curl http://localhost:5173/cdn-cgi/handler/scheduled
```

### よく使うコマンド

| コマンド             | 内容                                   |
| -------------------- | -------------------------------------- |
| `pnpm run dev`       | 開発サーバー                           |
| `pnpm run typecheck` | 型の生成と型検査                       |
| `pnpm run lint`      | Biome による lint とフォーマットの検査 |
| `pnpm run format`    | フォーマット                           |
| `pnpm run deploy`    | ビルドしてデプロイ                     |

コミット前の検査には [lefthook](https://lefthook.dev/) を使っています。[aqua](https://aquaproj.github.io/) を使っている場合は `aqua i` のあと `lefthook install` で有効になります。

### 構成

React Router（フレームワークモード）を Cloudflare Workers で動かしています。データは D1（Prisma）、記事の本文は R2、フィードと記事の取得は Queues、定期処理は Cron Triggers です。チャットの返信、フィードと記事の取得、定期処理の中身は Durable Object の中で動かします（どれも CPU 時間が、Worker の 1 回の呼び出しに許される量を大きく超えるためです。Durable Object にデータは置きません）。UI は Mantine、文言は use-intl（`messages/ja.json` と `messages/en.json`）です。

```
src/
  app/        画面とルート（React Router）。_components / _helpers は画面共通
  components/ 画面に依らない UI 部品
  domain/     外部に依存しない型・規則・計算
  usecases/   書き込みを伴う処理。1 ファイル 1 ユースケース
  queries/    読み取り
  ports/      外部サービスのインターフェース
  adapters/   ports の実装（OpenAI、Anthropic、Google、HTTP など）
  di/         実行環境から adapters を組み立てる
  i18n/       言語の判定と文言の読み込み
  lib/        汎用の小さな関数
  worker/     Worker のエントリ（fetch / queue / scheduled）と Durable Object
  prisma/     Prisma クライアント
migrations/   D1 のマイグレーション（手書きの SQL）
messages/     文言
```

依存の向きは Biome の `noRestrictedImports` で検査しています。詳しい規約は `.claude/rules/` にあります。

### マイグレーション

`prisma/schema.prisma` を変えたら、対応する SQL を `migrations/` に手で書きます。D1 ではテーブルを作り直すマイグレーションが子テーブルの行を消してしまうため、`ALTER TABLE … ADD COLUMN` や `CREATE TABLE` で書いてください。

```sh
pnpm exec wrangler d1 migrations apply rss --local
```

## ライセンス

[MIT](LICENSE)
