# すべてのファイルに共通の決まり

このリポジトリのどこでコードを書くときにも守る。層ごとの決まりはこのディレクトリの他のファイルにあり、対象のファイルを扱うときに読み込まれる。

## このアプリ

- 利用者は 1 人。ログインもテナントも権限もない。入口の前に Cloudflare Access が立ち、Worker は Access の署名を確かめたリクエストにだけ応える(`src/worker/access.ts`)。
- 人に渡されるアプリでもある。各自が自分の Cloudflare アカウントにデプロイするので、環境に固有の値(`wrangler.jsonc`、`.dev.vars`)はコミットしない。足すときは `wrangler.example.jsonc` / `.dev.vars.example` と README の手順を同じ変更で直す。

## 層と依存

```
app, worker → usecases, queries, di, domain, lib, components, i18n
usecases    → domain, ports, prisma, lib
queries     → domain, prisma, lib
adapters    → ports, domain, lib
di          → adapters, ports, domain, lib
ports       → domain, lib
domain      → lib
components  → components, lib
```

- 向きは `biome.json` の `noRestrictedImports` が止める。止められたら、依存を足すのではなく置き場所を考え直す。
- 別の層のファイルは `@/` から始まるパスで import する。

## 書く前に

- これから作るものに一番近い既存の機能を探し、その形に合わせる。ファイルの配置、名前、層の分担、文言のキーの付け方。形があるのに新しい形を作らない。
- 汎用の処理(フィードや OPML のパース、HTML の変換、JWT、日付)には、定番で保守されているライブラリを使う。版は正確に固定する(`pnpm add -E`)。公開から 7 日たっていない版は入らない(`minimumReleaseAge`)ので、条件を満たす最新の版を選ぶ。
- 利用者が決められてよい値(間隔、上限、件数、モデル、文面)は定数にせず設定にする(`domain/settings.ts`、設定画面)。固定でよい値は、理由をコメントに書いた名前付きの定数にする。
- 頼まれたものだけを作る。備えを重ねない。

## コメントと名前

- コメントは英語で、理由だけを書く。コードからは分からない理由、制約、落とし穴。
- TODO コメントを書かない。
- 何であるかをそのまま名前にする。略さない。
- 1 ファイルの中は、export する型、export する関数、private な関数、private なデータの順。

## 文言と色

- ソースファイルに日本語を書かない。画面の文言は `messages/ja.json` と `messages/en.json` に、同じキーで置く。言語モデルが読む文は英語で書く。
- 色を部品に直接書かない。Mantine の変数か、`src/app/theme.ts` の `--app-*` 変数を使う。テーマごとに変わる色は `src/app/_helpers/themes/definitions.ts`。
- Tailwind は使わない。スタイルは Mantine の props と CSS Modules。

## 秘密

- API キーは Worker のシークレット(手元では `.dev.vars`)にだけ置く。値を表示しない、ログに書かない、query の戻り値に含めない。画面に出してよいのは「設定されているかどうか」だけ。
