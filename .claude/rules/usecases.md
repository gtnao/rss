---

paths:

- "src/usecases/**"

---

# usecases

usecase は 1 つの操作を行う。入口(ルートの action / loader、チャットのツール、Worker のキューと定期処理)が入力を検証してから呼ぶ。

## ファイルと名前

- 1 ファイルに export する関数を 1 つだけ置く。場所は `src/usecases/<もの>/<動詞>.ts`、名前は動詞 + もの(`feed/schedule.ts` なら `scheduleFeed`、`highlight-comment/add.ts` なら `addHighlightComment`)。
- usecase から別の usecase を呼ばない。共有する手順は `src/usecases/_helpers/` に置く(`article-text.ts`、`usage.ts`)。
- `type Args` と `type Result` は export せず、関数より上に書く。

## 引数と依存

- 引数は 1 つのオブジェクト `{ deps, input }`。要らない部分は省く。`deps` は外部サービスで、型は `src/ports` の port。実物は入口が `src/di` から取って渡す。
- `src/queries`・`src/di`・`src/adapters`・`src/app`・`src/i18n` は import しない(lint が止める)。必要な行は `getPrisma()` で自分で読む。
- 設定は入口が読んで `input` で渡す。usecase は設定を読まない。
- 今の時刻が判断に関わるときは `input.now` で受け取る。

## 結果と失敗

- 戻り値は `UsecaseResult<Failure, Value>`(`_helpers/result.ts`)。呼ぶ側が扱う失敗は `{ ok: false, failure: { kind } }` で返し、例外で投げない。
- 人に見せる文言は返さない。`failure.kind` を文言にするのは入口。
- 外部サービスが使えない・答えないときは `unavailable`。アダプターが `null` を返すので、それを失敗にする。
- 同じ操作をやり直しても同じ結果になるようにする。すでにあるものを足す、すでに無いものを消す、は成功。

## 外部サービス

- モデルや翻訳を呼んだら `recordUsage` で記録する。用途は `domain/usage.ts` の `usagePurposes` から選び、無ければ足す(画面の内訳と文言も)。
- 1 回の定期処理で扱う件数には上限を付け、次の回が続きを取るようにする。Worker の実行時間とサブリクエスト数に限りがある。
- D1 は 1 つの問い合わせに渡せる値が 100 個ほど。`in` に渡す ID は 90 個ずつに分ける。
