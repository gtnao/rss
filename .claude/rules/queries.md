---

paths:

- "src/queries/**"

---

# queries(`src/queries`)

query は表示のために読む。呼ぶのは `src/app` と `src/worker`。usecase は呼べない。

- モデルごとに 1 ファイル。第 1 引数に `db: Database`、引数があればその後に `input` のオブジェクトを 1 つ取る: `listArticleHighlights(db, { articleId })`。
- `list<Models>` は複数の行、`find<Model>` は無ければ `null`、それ以外は返すものを名前にする(`count…`、`search…`、`read…`)。
- `select` で使う列を挙げて読む。行全体を返さない。
- 順に表示する一覧には必ず `orderBy` を付ける。ID は UUIDv7 なので `{ id: "asc" }` が作成順。
- 書かない。書き込みは usecase。
- 設定は `readSettings(db)` で読む。query は設定を読んでよい。
- 全文検索は FTS5 の `article_texts`(trigram)。3 文字に満たない語は索引に掛からないので `LIKE` に落とす(`findArticleIdsByText`)。
