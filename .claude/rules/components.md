---
paths:
  - "src/components/**"
  - "src/app/**/_components/**"
---

# 画面の部品

- `src/components/<name>/` には、アプリのことを何も知らない部品を置く。import してよいのは Mantine、他の共通部品、`src/lib` だけ。文言は props で受け取る。
- ルート、翻訳、ドメインを知る部品は、使うものすべてに共通する一番近い `_components` に置く。
- props の型は `type Props` としてファイルの上に書き、何であるかが名前から分からないものにはコメントを付ける。
- スタイルは同じ名前の `*.module.css`。色・幅・高さは変数から取る。数値を直に書くのは、その部品だけの寸法に限る。
- ボタンだけのアイコンには `aria-label` と `Tooltip` を付ける。
- 設定の 1 項目は `SettingRow`、まとまりは `SettingGroup`(`src/app/settings/_components/setting-layout.tsx`)、入力は `setting-fields.tsx` の部品を使う。新しい見た目を作らない。
- ブラウザにしかないもの(`CSS.highlights`、`document`、`localStorage`)は effect の中で使い、無い環境では何もしないようにする。
