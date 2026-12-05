---
paths:
  - "prisma/**"
  - "migrations/**"
---

# スキーマとマイグレーション

- モデルを `prisma/schema.prisma` に書き、対応する SQL を `migrations/NNNN_<内容>.sql` に手で書く。Prisma にマイグレーションを作らせない。
- D1 では、テーブルを作り直すマイグレーション(Prisma が列の変更で出す `CREATE TABLE new_…` → `DROP TABLE`)が子テーブルの行を `ON DELETE CASCADE` で消す。列を足すのは `ALTER TABLE … ADD COLUMN`、列を消すのは `ALTER TABLE … DROP COLUMN`、新しいものは `CREATE TABLE` で書く。
- 形を変えるときは、今ある値を新しい形に移す文を同じマイグレーションに入れる(`0020_highlight_comments.sql`)。
- ID は UUIDv7(`@default(uuid(7))`)。作成順に並ぶので、作成順の並びに使える。
- テーブルと列の名前はスネークケース(`@@map`、`@map`)。子の行には `onDelete: Cascade` を付ける。
- 全文検索の `article_texts` は FTS5 の仮想テーブルで、Prisma のモデルには無い。読むのは `$queryRaw`、書くのは `usecases/_helpers/article-text.ts`。
- 適用は、手元が `pnpm exec wrangler d1 migrations apply rss --local`、本番が `--remote`。本番に適用してからデプロイする。
- 本番のデータを消す・作り直す操作は、利用者に確かめてから行う。
