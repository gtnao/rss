# 作業の進め方

## 確かめる

- 終える前に `pnpm exec biome check --write` と `pnpm run typecheck` を通す。
- 画面を作った・変えたら、開発サーバーを動かしてスクリーンショットを撮り、PC の幅とスマホの幅(390px)の両方を目で確かめる。横にはみ出していないこと(`scrollWidth - innerWidth` が 0)、コンソールにエラーがないことも見る。
- テーマに関わる変更は、ライトとダークの両方で見る。
- 定期処理を変えたら、手元で `curl http://localhost:<port>/cdn-cgi/handler/scheduled` を叩いて動かす。
- 確かめたことと推測を分ける。実行していないもの、見ていない画面を「確かめた」と書かない。本番は Access の後ろにあり外から見られないので、手元で確かめたことと本番で未確認のことを分けて伝える。

## 機能を足したら

1 つの機能は 1 か所では終わらない。次を同じ変更で見る。

- 設定で変えられるべき値はないか。あれば設定画面のどのカテゴリのどのグループか。
- チャットのツールとシステムプロンプト(`src/app/chats/_helpers/chat-tools.ts`、`src/domain/chat.ts`)が、新しいページや操作を知っているか。
- 外部サービスを呼ぶなら、利用の記録(`recordUsage`)と用途(`domain/usage.ts`)、単価(`domain/ai-price.ts`)。
- キーがないときにどう見えるか。項目を隠すか、動かない理由を書く。
- 記事を消す処理(`usecases/article/purge.ts`)が、残すべきものを残すか。全文検索の索引(`article_texts`)に載せるべき文か。
- README の「できること」。

## コミット

- 件名は英語の命令形の 1 文で、何がどうなるかを書く(`Mute what the reader does not want, and let old articles go`)。接頭辞(`feat:` など)は付けない。
- 1 つのコミットは 1 つのまとまりにする。lint や型が落ちる状態を積まない。
