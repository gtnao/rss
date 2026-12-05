---
paths:
  - "src/ports/**"
  - "src/adapters/**"
  - "src/di/**"
---

# ports / adapters / di

- port(`src/ports`)は、外部サービスに頼む 1 つのことをインターフェースで表す。提供元の名前や SDK の型を出さない。
- adapter(`src/adapters/<提供元>/`)が port を実装する。同じ port を OpenAI と Anthropic の両方が実装するときは、指示文とスキーマを `src/domain` から取り、提供元ごとの違い(呼び方、キャッシュの印、使用量の読み方)だけを書く。
- adapter は例外を外に出さない。呼べなかった・答えが形に合わなかったときは `console.error` して `null` を返す。
- 使用量(入力・出力・キャッシュから読んだ入力のトークン数)は答えと一緒に返す。記録するのは usecase。
- タイムアウトを必ず付ける(`AbortSignal.timeout`)。再試行は多くて 1 回。
- di(`src/di`)は環境(シークレット、バインディング)から adapter を組み立てる。キーが無いサービスは `null` を返し、入口はそれを「使えない」として扱う。
- モデル ID を adapter に固定しない。設定(`chatModel` など)と `resolveAiModel` で決める。
- Workers AI のバインディングは使わない。開発サーバーが workers.dev への接続を要し、Access の後ろでは起動できない。
