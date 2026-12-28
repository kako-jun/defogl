# 名前の確認（DEFOGL / defogl）

Issue #3 の調査記録。確認日は **2026-12-28**。調査・記録のみで、出願・登録・購入はしていない。
結果は確認時点のもので、将来の登録・出願を保証しない。断定できない項目は「未確認」と正直に残す。

## まとめ

| 項目 | 結果 |
|---|---|
| パッケージ名（crates.io / npm / PyPI） | 3件とも完全一致 `defogl` は **404（未登録）** だった |
| ドメイン | `.com` / `.net` / `.dev` / `.app` は RDAP で **404（登録レコードなし）**。`.org` / `.io` / `.jp` / `.co.jp` は RDAP の直接確認ができず **一部未確認**（下記。DNS は全て NXDOMAIN） |
| 商標（日本・米国） | 一般 Web 検索で確認できた範囲では完全一致 `DEFOGL` の商標は **見当たらなかった**。ただし J-PlatPat / USPTO のデータベース検索そのものは自動照会できず **未確認** が残る。完全一致ではない類似名（DEFOLD、DEFOG）は存在する |

つまり、パッケージ名と主要ドメインについては完全一致の衝突は確認されなかったが、
商標については「衝突なし」と断定はできない（専門家による正式な商標調査ではない）。

## 1. パッケージ名

確認手段: 各レジストリの公開 API を `curl` で照会した（crates.io は User-Agent ヘッダが無いと 403 を返すため、User-Agent を付けて照会した）。

| レジストリ | 照会先 | 結果（2026-12-28） |
|---|---|---|
| crates.io | `GET https://crates.io/api/v1/crates/defogl` | **HTTP 404**、`{"errors":[{"detail":"crate \`defogl\` does not exist"}]}` |
| npm | `GET https://registry.npmjs.org/defogl` | **HTTP 404**、`{"error":"Not found"}` |
| PyPI | `GET https://pypi.org/pypi/defogl/json` | **HTTP 404**、`{"message": "Not Found"}` |

参考: npm のスコープ名 `@defogl/core` も 404 だった。

類似名として既に使われているもの（完全一致ではない）:

- PyPI に `defog`（Defog AI の Python ツールキット）がある。
- crates.io に `deflang` という別言語の crate がある。

## 2. ドメイン

確認手段: RDAP の公開照会（`rdap.org` 経由および各レジストリの RDAP）と、
補助として Google Public DNS（DNS over HTTPS）で NS を照会した（`Status: 3` = NXDOMAIN は、その名前が DNS に存在しない応答）。

| ドメイン | RDAP | Google DNS（NS 照会） | 判定 |
|---|---|---|---|
| `defogl.com` | Verisign RDAP（`rdap.verisign.com/com/v1/domain/defogl.com`）が **404** | NXDOMAIN | 登録は見つからなかった |
| `defogl.net` | Verisign RDAP が **404** | NXDOMAIN | 登録は見つからなかった |
| `defogl.dev` | Google（Charleston Road Registry）RDAP が `"defogl.dev not found"` で **404** | NXDOMAIN | 登録は見つからなかった |
| `defogl.app` | Google RDAP が `"defogl.app not found"` で **404** | NXDOMAIN | 登録は見つからなかった |
| `defogl.org` | PIR の RDAP と `rdap.org` が **403（blocked）** で直接確認できず | NXDOMAIN | **RDAP は未確認**。NXDOMAIN は未登録を示唆するが、RDAP の 404 では裏付けられていない |
| `defogl.io` | `rdap.org` は `"No RDAP service is available for this resource"` で 404（権威 RDAP の回答ではない）。Identity Digital の RDAP は接続できず（HTTP 000） | NXDOMAIN | **RDAP は未確認**。同上 |
| `defogl.jp` | `rdap.org` は `"No RDAP service is available for this resource"` で 404（同上）。この環境には `whois` コマンドがなく JPRS WHOIS の直接照会はできなかった | NXDOMAIN | **RDAP/WHOIS は未確認**。同上 |
| `defogl.co.jp` | 同上 | NXDOMAIN | **RDAP/WHOIS は未確認**。同上 |

注意: この VM のローカル DNS は特殊な応答（`198.18.x.x`）を返したため使わず、Google Public DNS の応答を補助証拠にした。
RDAP で 404 が返ったものも「確認時点で登録レコードが見つからなかった」という意味で、取得可能性の保証ではない（プレミアム価格・取得条件はレジストラ側で別途確認が要る）。

## 3. 商標（日本・米国）

### 確認できた範囲

- 一般 Web 検索（検索語: `DEFOGL trademark`、`defogl 商標`、`"defogl" trademark USPTO`、`"DEFOGL"`）では、
  完全一致する `DEFOGL` / `defogl` の商標・製品・言語は見当たらなかった。`"DEFOGL"` のヒットは無関係な `DEFOG`（遺伝子・MRI の学術用語）などだった。
- Issue 本文にあった先行メモ（一般 Web 検索1回で同じ名前の言語は見当たらなかった）とも矛盾しない。

### 未確認として残る部分（重要）

- **日本（J-PlatPat）**: トップページ（`https://www.j-platpat.inpit.go.jp/`）には到達できたが、商標検索は JavaScript アプリケーションで、
  この環境の公開照会（curl / テキスト取得）では検索クエリを実行できなかった。よって **J-PlatPat のデータベースで `DEFOGL` を検索したとは言えない**。
- **米国（USPTO）**: Trademark Search（`https://tmsearch.uspto.gov/search/search-information`）のページには到達できたが、こちらも JavaScript アプリケーションで、
  API への直接 POST は応答が得られなかった（タイムアウト）。よって **USPTO のデータベースで `DEFOGL` を検索したとは言えない**。
- WIPO Madrid Monitor が検索に混ざって出てくるのは `DEFOG` 等ではなく他社の無関係な標章（例: Deff Corporation、https://www3.wipo.int/madrid/monitor/en/showData.jsp?ID=ROM.1452053）で、`DEFOGL` 完全一致ではなかったが、
  これは WIPO Global Brand Database を直接検索した結果ではない。

したがって商標については、**公開 Web 検索で確認できた範囲では完全一致は見当たらなかった**、が正確な表現で、
正式な出願を考える場合は J-PlatPat / USPTO をブラウザで直接検索するか、弁理士による調査が要る。

### 類似名（完全一致ではないが、判断材料として記録する）

- **DEFOLD**: ゲームエンジン Defold。公式サイトの Logo & Trademark ページ（https://defold.com/logo-and-trademark/）は「The Defold name and logo are registered trademarks of the Defold Foundation」と述べ、
  二次情報（goerwin の USPTO 紹介ページ、https://goerwin.com/trademark/86869915-defold）では米国登録番号 5080660（Class 9 等）とされる。
  `DEFOGL` と `DEFOLD` は6文字で `DEFO` を共有し、ソフトウェア分野も近い。綴りは異なるが、類似性の要否判断はこの記録ではしない（専門家の判断事項として残す）。
- **DEFOG / Defog**: Defog AI（`defog.ai`、自然言語→SQL。PyPI の `defog` は https://pypi.org/project/defog/）、学術上の DEFOG（遺伝子解析 2002、MRI の DEFOG 法）、DeFog（Fog Computing Benchmarks）など。
  `DEFOGL` は `DEFOG` + `L` で、完全一致ではない。

## 結論

- **パッケージ名**: 2026-12-28 時点で crates.io / npm / PyPI の完全一致 `defogl` は未登録だった。
- **ドメイン**: `.com` / `.net` / `.dev` / `.app` は RDAP 404 で登録が見つからなかった。`.org` / `.io` / `.jp` / `.co.jp` は DNS NXDOMAIN だが RDAP/WHOIS の直接確認は未確認として残る。
- **商標**: 公開 Web 検索の範囲では完全一致は見当たらなかったが、J-PlatPat / USPTO のデータベース直接検索は未確認。類似名 DEFOLD（登録商標あり）・DEFOG 系の存在は記録した。
- 名前をプロジェクト名として使い続けること自体を妨げる完全一致の衝突は、今回確認できた範囲では見つからなかった。
  一方で、商標登録の可否や類似商標との衝突の有無を断定する記録ではない。
- 未確認分の追跡は #14（J-PlatPat / USPTO のブラウザ直接検索、WIPO Global Brand Database の直接検索と、`.org` / `.io` / `.jp` / `.co.jp` の RDAP/WHOIS 直接確認）に切り出した。
