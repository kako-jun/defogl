# 名前の確認（DEFOGL / defogl）

Issue #3 の調査記録。初回確認日は **2026-12-28**、未確認分の追跡（Issue #14）は **2026-12-30**。調査・記録のみで、出願・登録・購入はしていない。
結果は確認時点のもので、将来の登録・出願を保証しない。断定できない項目は「未確認」と正直に残す。

## まとめ

| 項目 | 結果 |
|---|---|
| パッケージ名（crates.io / npm / PyPI） | 3件とも完全一致 `defogl` は **404（未登録）** だった |
| ドメイン | `.com` / `.net` / `.dev` / `.app` / `.org` は RDAP で **404（登録レコードなし）**。`.jp` / `.co.jp` は JPRS WHOIS で **登録なし**（いずれも 2026-12-30 追跡で確認）。`.io` のみ RDAP の直接確認ができず **未確認**（下記。DNS は全て NXDOMAIN） |
| 商標（日本・米国・国際） | J-PlatPat / USPTO / WIPO Global Brand Database をブラウザで直接検索し（2026-12-30 追跡）、完全一致 `DEFOGL` は **いずれもヒット0件** だった。一般 Web 検索（2026-12-28）でも完全一致は見当たらなかった。完全一致ではない類似名（DEFOLD、DEFOG）は存在する |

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
2026-12-30 の追跡（Issue #14）では、残っていた `.org` / `.io` / `.jp` / `.co.jp` について、各レジストリの RDAP をブラウザで直接開く方法と、JPRS WHOIS の Web 検索で直接検索する方法で再確認した。

| ドメイン | RDAP | Google DNS（NS 照会） | 判定 |
|---|---|---|---|
| `defogl.com` | Verisign RDAP（`rdap.verisign.com/com/v1/domain/defogl.com`）が **404** | NXDOMAIN | 登録は見つからなかった |
| `defogl.net` | Verisign RDAP が **404** | NXDOMAIN | 登録は見つからなかった |
| `defogl.dev` | Google（Charleston Road Registry）RDAP が `"defogl.dev not found"` で **404** | NXDOMAIN | 登録は見つからなかった |
| `defogl.app` | Google RDAP が `"defogl.app not found"` で **404** | NXDOMAIN | 登録は見つからなかった |
| `defogl.org` | 2026-12-28 時点では PIR の RDAP と `rdap.org` が **403（blocked）** で直接確認できなかった。**2026-12-30 追跡**: PIR RDAP をブラウザで直接開き、`errorCode: 404, title: "Object not found"` を確認（前回の 403 blocked は解消） | NXDOMAIN | 登録は見つからなかった（2026-12-30 に RDAP で裏付けられた） |
| `defogl.io` | `rdap.org` は `"No RDAP service is available for this resource"` で 404（権威 RDAP の回答ではない）。**2026-12-30 追跡でも**: Identity Digital の RDAP（`rdap.identitydigital.services` / `rdap.identity.digital`）は curl・ブラウザとも `"Your request was blocked."` で遮断され続け、ICANN Lookup は `"No registry RDAP server was identified for this domain."` と表示するのみで有無を示さなかった | NXDOMAIN | **RDAP は未確認**（2026-12-30 追跡でも解消せず）。NXDOMAIN は未登録を示唆するが、RDAP の 404 では裏付けられていない |
| `defogl.jp` | `rdap.org` は `"No RDAP service is available for this resource"` で 404（同上）。2026-12-28 時点では JPRS WHOIS の直接照会はできなかった。**2026-12-30 追跡**: JPRS WHOIS の Web 検索で直接検索し、「該当するデータがありません。」を確認 | NXDOMAIN | 登録は見つからなかった（2026-12-30 に JPRS WHOIS で確認） |
| `defogl.co.jp` | 同上。**2026-12-30 追跡**: JPRS WHOIS の Web 検索で直接検索し、「該当するデータがありません。」を確認 | NXDOMAIN | 登録は見つからなかった（2026-12-30 に JPRS WHOIS で確認） |

注意: この VM のローカル DNS は特殊な応答（`198.18.x.x`）を返したため使わず、Google Public DNS の応答を補助証拠にした。
RDAP で 404 が返ったものも「確認時点で登録レコードが見つからなかった」という意味で、取得可能性の保証ではない（プレミアム価格・取得条件はレジストラ側で別途確認が要る）。

## 3. 商標（日本・米国・国際）

### 確認できた範囲

- 一般 Web 検索（検索語: `DEFOGL trademark`、`defogl 商標`、`"defogl" trademark USPTO`、`"DEFOGL"`）では、
  完全一致する `DEFOGL` / `defogl` の商標・製品・言語は見当たらなかった。`"DEFOGL"` のヒットは無関係な `DEFOG`（遺伝子・MRI の学術用語）などだった。
- Issue 本文にあった先行メモ（一般 Web 検索1回で同じ名前の言語は見当たらなかった）とも矛盾しない。

### データベースの直接検索（2026-12-30 追跡、Issue #14）

2026-12-28 時点で未確認だったデータベース検索を、ブラウザで実際に検索を実行して確認した。

| データベース | 検索条件 | 結果（2026-12-30） |
|---|---|---|
| 日本（J-PlatPat） | 商標（検索用）・キーワード `DEFOGL`・完全一致 | **ヒット0件**（画面表示「検索ヒット件数 (0)」「検索結果は0件でした」） |
| 米国（USPTO Trademark Search） | Wordmark・`DEFOGL`、全ステータス対象 | **"No results found"**、Live 0 / Dead 0 |
| WIPO Global Brand Database | Brand name `DEFOGL`・完全一致（Match exact expression） | **"No results found!"** |

### 2026-12-28 時点で未確認だった部分（2026-12-30 に解消）

- **日本（J-PlatPat）**: 2026-12-28 時点では、トップページ（`https://www.j-platpat.inpit.go.jp/`）には到達できたが、商標検索は JavaScript アプリケーションで、
  この環境の公開照会（curl / テキスト取得）では検索クエリを実行できなかった。2026-12-30 の追跡でブラウザから直接検索を実行し、上記のとおりヒット0件を確認した。
- **米国（USPTO）**: 2026-12-28 時点では、Trademark Search（`https://tmsearch.uspto.gov/search/search-information`）のページには到達できたが、こちらも JavaScript アプリケーションで、
  API への直接 POST は応答が得られなかった（タイムアウト）。2026-12-30 の追跡でブラウザから直接検索を実行し、上記のとおり結果なしを確認した。
- WIPO Madrid Monitor が検索に混ざって出てくるのは `DEFOG` 等ではなく他社の無関係な標章（例: Deff Corporation、https://www3.wipo.int/madrid/monitor/en/showData.jsp?ID=ROM.1452053）で、`DEFOGL` 完全一致ではなかったが、
  これは WIPO Global Brand Database を直接検索した結果ではなかった。2026-12-30 の追跡で WIPO Global Brand Database を直接検索し、上記のとおり結果なしを確認した。

したがって商標については、**公開 Web 検索（2026-12-28）と J-PlatPat / USPTO / WIPO Global Brand Database の直接検索（2026-12-30）のいずれでも完全一致は見当たらなかった**、が正確な表現で、
正式な出願を考える場合は弁理士による調査が要る。

### 類似名（完全一致ではないが、判断材料として記録する）

- **DEFOLD**: ゲームエンジン Defold。公式サイトの Logo & Trademark ページ（https://defold.com/logo-and-trademark/）は「The Defold name and logo are registered trademarks of the Defold Foundation」と述べ、
  二次情報（goerwin の USPTO 紹介ページ、https://goerwin.com/trademark/86869915-defold）では米国登録番号 5080660（Class 9 等）とされる。
  `DEFOGL` と `DEFOLD` は6文字で `DEFO` を共有し、ソフトウェア分野も近い。綴りは異なるが、類似性の要否判断はこの記録ではしない（専門家の判断事項として残す）。
- **DEFOG / Defog**: Defog AI（`defog.ai`、自然言語→SQL。PyPI の `defog` は https://pypi.org/project/defog/）、学術上の DEFOG（遺伝子解析 2002、MRI の DEFOG 法）、DeFog（Fog Computing Benchmarks）など。
  `DEFOGL` は `DEFOG` + `L` で、完全一致ではない。

## 結論

- **パッケージ名**: 2026-12-28 時点で crates.io / npm / PyPI の完全一致 `defogl` は未登録だった。
- **ドメイン**: `.com` / `.net` / `.dev` / `.app` は RDAP 404 で登録が見つからなかった。2026-12-30 の追跡で `.org` も RDAP 404 で裏付けられ、`.jp` / `.co.jp` も JPRS WHOIS で登録なしを確認した。残る未確認は `.io` のみ（DNS NXDOMAIN だが、RDAP の直接確認は遮断され続け未確認）。
- **商標**: 公開 Web 検索（2026-12-28）の範囲では完全一致は見当たらなかった。2026-12-30 の追跡で J-PlatPat / USPTO / WIPO Global Brand Database の直接検索でも完全一致はヒット0件だった。類似名 DEFOLD（登録商標あり）・DEFOG 系の存在は記録した。
- 名前をプロジェクト名として使い続けること自体を妨げる完全一致の衝突は、今回確認できた範囲では見つからなかった。
  一方で、商標登録の可否や類似商標との衝突の有無を断定する記録ではない。
- 未確認分の追跡は #14 に切り出した。2026-12-30 の追跡で商標データベース3件と `.org` / `.jp` / `.co.jp` は解消し、未確認として残るのは `defogl.io` の RDAP 直接確認のみ。
