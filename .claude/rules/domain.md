---

paths:

- "src/domain/**"

---

# ドメイン(`src/domain`)

ほかのすべての層が共有する型と決まりを置く。DB もリクエストも時計も知らない。

- import してよいのは `src/domain` と `src/lib`、それに環境に頼らない npm パッケージ(`zod`、型だけの `ai` など)。
- 今の時刻が要る関数は `now: Date` を引数で受け取る。`new Date()` を呼ばない。
- 長さ・範囲・件数の上限は `<もの><性質>Length` / `…Range` / `…Limit` として export し、入口のスキーマと画面の入力の両方がそれを使う。
- 言語モデルに渡す指示文と、その答えのスキーマはここに置く(`interest.ts` の `ratingInstructions` と `ratingsSchema`、`chat.ts` の `chatSystemPrompt`)。アダプターごとに書かない。
- 設定は `settings.ts` の `settingsSchema` の 1 か所で決める。どの項目も `.catch(既定値)` を持ち、保存された値が壊れていても読める。項目を足すときはコメントに「何を決めるか」を書く。
- 定期処理の間隔に縛られる値は `scheduleIntervalMinutes` から導く。
