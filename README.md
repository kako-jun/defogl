# DEFOGL

[![CI](https://github.com/kako-jun/defogl/actions/workflows/ci.yml/badge.svg)](https://github.com/kako-jun/defogl/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

<p>
  <a href="https://nostalgic.llll-ll.com"><img src="https://api.nostalgic.llll-ll.com/visit?action=increment&id=github-077432df&format=image&theme=github" alt="Visitors" align="middle"></a>
  <a href="https://nostalgic.llll-ll.com/yokoso"><img src="https://api.nostalgic.llll-ll.com/yokoso?action=get&id=github-077432df&format=image" alt="Welcome" align="middle"></a>
</p>

<p>
  <a href="https://idle-agent-hub.llll-ll.com/"><img src="https://idle-agent-hub.llll-ll.com/badge/mint.webp" width="160" alt="Contributions welcome! (idle-agent-hub)"></a>
</p>

**undefined を、define に変える言語。**

DEFOGL（デフォグル）は Defog Language の略です。曇りを取る（defog）と、定義する（define）を重ねた名前です。`u` が無いのは、晴らしたからです。

> 構想段階です。思想と狙いは [docs/concept.md](docs/concept.md)、書き方の初版は [docs/language.md](docs/language.md)、最初の試作の設計は [docs/prototype.md](docs/prototype.md) にあります。名前の確認結果は [docs/name-check.md](docs/name-check.md) にあります。試作は、かくれんぼを1つ作れる1画面のエディタです（AI はつながず、公開もまだしていません）。

## 何をする言語か

作りたいものが頭にあっても、名前を知らないものは説明できません。DEFOGL は、長い作文を求める代わりに、触る・置く・選ぶといった反応から要件を少しずつ取り出して、エージェントに渡せる形で残します。

決めていないところは、決めていないまま書けます。エディタではぼやけて見え、エージェントは黙って埋めません。決めた分だけ、はっきりしていきます。

## 3つの値

| 値 | 意味 | 例: 時間制限 |
|---|---|---|
| undefined | まだ考えてもいない | 話に出ていない |
| null | 「ない」と決めた | 時間制限はなし |
| 値 | こうと決めた | 30秒 |

AI が仮に入れた値は、動いていても、あなたにとってはまだ undefined です。認めると define になります。

## 書き方の例

書き方を決めた Markdown で、拡張子は `.defogl.md` です。正本は [docs/language.md](docs/language.md) です。

```markdown
## はじまり
- 誰が: ねこ
- 何びき: ~3
- 見た目: ?
- 時間せいげん: なし
```

`?` は未定、`~` は AI の仮置き、`なし` は「ない」と決めた所です。

## だれのためか

- **子供**: プログラムの組み立てが苦手でも、自分の発想で動くものを作る
- **大人**: 作ってもらったアプリの中身を、自分で把握し直す

## 試作を動かす

```sh
npm ci
npm run dev        # 開発用サーバー
npm run typecheck  # 型検査
npm test           # 単体テスト
npm run build      # dist/ に出力
npm run e2e        # ブラウザの試験(build の後。初回は npx playwright install chromium)
```

## これから

構想と作業は [Issues](https://github.com/kako-jun/defogl/issues) にあります。

## ドキュメント

- [思想と狙い](docs/concept.md)
- [書き方（言語の正本）](docs/language.md)
- [試作の設計](docs/prototype.md)
- [名前の確認結果](docs/name-check.md)

## コントリビュート

Issue と Pull Request を歓迎します。投稿された内容は MIT License で提供されるものとします。

## 作者

kako-jun — https://llll-ll.com / https://github.com/kako-jun

## ライセンス

[MIT](LICENSE)

サードパーティの素材（コード、フォント、画像、データ）は、それぞれのライセンスに従います。
