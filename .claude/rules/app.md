---
paths:
  - "src/app/**"
  - "src/worker/**"
---

# 入口(`src/app`、`src/worker`)

## ルート

- ルートは `src/app/routes.ts` に書く。画面は `<機能>/page.tsx`、画面を持たないものは `<機能>/route.ts`。
- アドレスは `src/app/_helpers/routes.ts` の `routes` から取る。文字列で書かない。
- その機能だけの部品は `<機能>/_components/`、補助は `<機能>/_helpers/`。複数の機能が使うものは一番近い共通の親(`src/app/_components`、`src/app/_helpers`)。
- `page.tsx` が長くなったら(目安 400 行)、フック、まとまった表示、モーダルを `_components` / `_helpers` に出す。

## loader と action

- loader は query を呼んで表示に要るものだけを返す。秘密やキーの値を返さない。
- action は、フォームの値を zod の `discriminatedUnion("intent", …)` で検証してから usecase を呼ぶ。検証に落ちたら 400。
- 設定の変更は `intent: "settings"` に、変える項目だけの JSON を送る(`useSaveSettings`)。項目ごとの intent を作らない。
- `failure.kind` を文言にするのはここ(`actionFailure`)。
- 設定は入口が `readSettings` で読み、usecase に `input` で渡す。

## 画面の動き

- 押したらすぐ変わって見えるようにする。`fetcher.formData` から、サーバーが答える前の状態を表示する。
- 設定は変えたその場で保存する。保存ボタンを置かない。画面のほかに変化が出ないもの(数値、文面)は「保存しました」と知らせる。
- テーマとフォントは設定(DB)にあり、ルートの loader が読んでサーバーが最初から選ばれた見た目で描く。クライアントで読み直して描き直さない(ちらつく)。端末ごとの好み(ライト / ダーク、スクロールで既読)だけがブラウザに残る。
- スマホの幅で成り立つことを先に決める。横に並べるのは余白があるときだけ(コンテナクエリか `min-width`)。
- 日本語の入力では、変換を確定する Enter で送信しない(`event.nativeEvent.isComposing`)。

## Worker(`src/worker`)

- `main.ts` は Access の確認、`fetch`、キュー、定期処理をつなぐだけ。処理は usecase に書く。
- 定期処理は 30 分ごと(`wrangler.jsonc` の cron と `scheduleIntervalMinutes`)。1 つが失敗しても次が動くように、順に呼ぶそれぞれを独立させる。
- 手元(`import.meta.env.DEV`)では Access を確かめない。それ以外で確認を緩める分岐を足さない。
