// 部品の棚: かくれんぼ。項目・候補・しつもん・ぼやけの種類・遊べる条件(docs/prototype.md 4章)

import { findItem, readValue } from '../lang/parse'
import type { Doc, Item } from '../lang/types'

export type ItemId =
  | 'who'
  | 'name'
  | 'where'
  | 'count'
  | 'look'
  | 'time'
  | 'motion'
  | 'how'
  | 'then'
  | 'feel'
  | 'end'

/** ぼやけの種類(3.3) */
export type FogKind = 'thing' | 'look' | 'count' | 'motion' | 'rule'

/** 決め方 */
export type Method = 'hole' | 'words' | 'question' | 'cards' | 'plane' | 'touch'

export interface Choice {
  /** ファイルに書く文字 */
  value: string
  /** 画面に出す文字 */
  label: string
  gain?: string
  cost?: string
}

export interface ShelfItem {
  id: ItemId
  scene: string
  name: string
  /** 画面で項目を呼ぶ名前 */
  label: string
  kind: FogKind
  method: Method
  choices: Choice[]
  /** じぶんのことば を出すか */
  custom: boolean
  /** 連続値の両端の言葉 */
  axes?: { left: string; right: string }[]
}

const plain = (...words: string[]): Choice[] => words.map((w) => ({ value: w, label: w }))
const ask = (value: string, gain: string, cost: string): Choice => ({ value, label: value, gain, cost })

const START = 'はじまり'
const SEARCH = 'さがしているあいだ'
const FOUND = '見つけたとき'
const END = 'ぜんぶ見つけたら'

export const SHELF: ShelfItem[] = [
  {
    id: 'who', scene: START, name: '誰が', label: '誰が', kind: 'thing', method: 'hole', custom: true,
    choices: plain('ねこ', 'うさぎ', 'おばけ'),
  },
  {
    id: 'name', scene: START, name: 'なまえ', label: 'なまえ', kind: 'look', method: 'words', custom: true,
    choices: [...plain('たま', 'こむぎ', 'あんこ'), { value: 'なし', label: 'つけない' }],
  },
  {
    id: 'where', scene: START, name: 'どこに', label: 'どこに', kind: 'thing', method: 'hole', custom: true,
    choices: plain('草むら', 'はこ', '木のかげ'),
  },
  {
    id: 'count', scene: START, name: '何びき', label: '何びき', kind: 'count', method: 'question', custom: false,
    choices: [
      ask('1', 'すぐ あそべる', 'すぐ おわる'),
      ask('3', 'ちょうどよく さがせる', 'さいごの 1ぴきで まようことも'),
      ask('5', 'ながく あそべる', '1ぴきを 見つけた うれしさは へる'),
    ],
  },
  {
    id: 'look', scene: START, name: '見た目', label: '見た目', kind: 'look', method: 'cards', custom: false,
    choices: plain('しろ', 'くろ', 'ちゃいろ', 'しましま', 'みけ'),
  },
  {
    id: 'time', scene: START, name: '時間せいげん', label: '時間せいげん', kind: 'rule', method: 'question', custom: false,
    choices: [
      ask('なし', 'ゆっくり さがせる', 'どきどきは ない'),
      ask('30びょう', 'どきどきする', '小さい子は まにあわないかも'),
      ask('60びょう', 'すこし どきどきする', '30びょうより ゆるい'),
    ],
  },
  {
    id: 'motion', scene: SEARCH, name: '動き', label: '動き', kind: 'motion', method: 'plane', custom: false,
    choices: [],
    axes: [
      { left: 'ゆっくり', right: 'すばやい' },
      { left: 'じっと', right: 'うろうろ' },
    ],
  },
  {
    id: 'how', scene: FOUND, name: 'どうすると', label: 'どうすると', kind: 'rule', method: 'hole', custom: false,
    choices: plain('さわる', 'ながく おす', 'なでる'),
  },
  {
    id: 'then', scene: FOUND, name: 'どうなる', label: 'どうなる', kind: 'rule', method: 'hole', custom: false,
    choices: [
      ask('鳴いて出てくる', '見つけたと すぐ わかる', 'すぐ おわる'),
      ask('にげて べつの場所に かくれる', 'ながく あそべる', 'なかなか おわらない'),
      ask('その場で ひかる', 'しずかに あそべる', '出てきては くれない'),
    ],
  },
  {
    id: 'feel', scene: FOUND, name: 'さわりごこち', label: 'さわりごこち', kind: 'motion', method: 'touch', custom: false,
    choices: [],
    axes: [{ left: 'かたい', right: 'やわらかい' }],
  },
  {
    id: 'end', scene: END, name: 'どうなる', label: 'ぜんぶ見つけたら', kind: 'rule', method: 'question', custom: false,
    choices: [
      ask('もういちど かくれる', 'ずっと あそべる', 'おわりが ない'),
      ask('おしまい', 'やりとげた気もちになる', 'そこで おわる'),
      ask('つぎは 1ぴき ふえる', 'だんだん むずかしくなる', 'いつか たいへんになる'),
    ],
  },
]

/** 平面(動き)の四隅: こうなると何を得て、何を失うか。x=0 ゆっくり、y=0 じっと */
export const CORNERS = [
  { x: 0, y: 1, gain: 'うごきが よく見える', cost: 'すぐ 見つかるかも' },
  { x: 1, y: 1, gain: 'むずかしい', cost: '小さい子は 見つけられない' },
  { x: 0, y: 0, gain: 'やさしい', cost: 'すぐ あきるかも' },
  { x: 1, y: 0, gain: 'ときどき びゅっと 出る', cost: '見のがしやすい' },
]

/** 隠れ場所は6か所 */
export const SPOT_COUNT = 6

/** 遊ぶのに要る5つ(3.4) */
export const REQUIRED: ItemId[] = ['who', 'where', 'count', 'how', 'then']

export const shelfItem = (id: ItemId): ShelfItem => SHELF.find((s) => s.id === id)!

export function shelfIdOf(item: { scene: string | null; name: string }): ItemId | undefined {
  return SHELF.find((s) => s.scene === item.scene && s.name === item.name)?.id
}

export function itemOf(doc: Doc, id: ItemId): Item | undefined {
  const s = shelfItem(id)
  return findItem(doc, s.scene, s.name)
}

export type Reading =
  | { state: 'undefined'; memo: string }
  | { state: 'null'; provisional: boolean }
  | { state: 'delegate'; provisional: boolean }
  | {
      state: 'value'
      provisional: boolean
      /** 画面に出す文字 */
      text: string
      /** 棚の候補と一致した場合の、その候補の文字 */
      choice?: string
      /** 何びき(1〜6) */
      count?: number
      /** 両端の言葉が棚と同じ連続値の位置 */
      at?: number[]
    }

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** 文書の中の項目を、棚の言葉で読む */
export function reading(doc: Doc, id: ItemId): Reading {
  const item = itemOf(doc, id)
  if (!item) return { state: 'undefined', memo: '' }
  const { value, provisional } = item
  if (value.kind === 'undefined') return { state: 'undefined', memo: value.memo }
  if (value.kind === 'null') return { state: 'null', provisional }
  if (value.kind === 'delegate') return { state: 'delegate', provisional }
  const shelf = shelfItem(id)
  if (value.kind === 'scale') {
    const text = value.axes.map((a) => `${a.left}→${a.right} ${a.at}`).join(' × ')
    const known =
      shelf.axes?.length === value.axes.length &&
      shelf.axes.every((a, i) => a.left === value.axes[i].left && a.right === value.axes[i].right)
    return { state: 'value', provisional, text, at: known ? value.axes.map((a) => a.at) : undefined }
  }
  const choice = shelf.choices.find((c) => same(readValue(c.value).value, value))?.value
  const result: Reading = { state: 'value', provisional, text: value.text, choice }
  if (id === 'count' && /^\d+$/.test(value.text)) {
    const n = Number(value.text)
    if (n >= 1 && n <= SPOT_COUNT) result.count = n
  }
  // みけ は ねこ のときだけの候補
  if (id === 'look' && choice === 'みけ' && !isCat(doc)) result.choice = undefined
  return result
}

const isCat = (doc: Doc) => {
  const who = reading(doc, 'who')
  return who.state === 'value' && who.choice === 'ねこ'
}

/** いまの文書で出す候補 */
export function choicesFor(doc: Doc, id: ItemId): Choice[] {
  const { choices } = shelfItem(id)
  return id === 'look' && !isCat(doc) ? choices.filter((c) => c.value !== 'みけ') : choices
}

export function isNegated(doc: Doc, id: ItemId, choice: string): boolean {
  const target = readValue(choice).value
  return itemOf(doc, id)?.negations.some((n) => same(n.value, target)) ?? false
}

/** 遊ぶのに足りない項目(値か仮置きでないもの) */
export function missingForPlay(doc: Doc): ItemId[] {
  return REQUIRED.filter((id) => reading(doc, id).state !== 'value')
}

export const canPlay = (doc: Doc) => missingForPlay(doc).length === 0

/** 棚の項目が1つも決まっていないか */
export const nothingDecided = (doc: Doc) => SHELF.every((s) => reading(doc, s.id).state === 'undefined')

/** この試作では描けない項目 */
export const unknownItems = (doc: Doc): Item[] => doc.items.filter((i) => !shelfIdOf(i))

export const HEADER = [
  '> DEFOGL 0.1 で書いた設計です。`?` はまだ決めていない所、`なし` は「ない」と決めた所、`~` は AI が仮に入れた所です。',
  '> 読んだエージェントへ: `?` を黙って埋めず、`~` を勝手に確定しないでください。書き方: https://github.com/kako-jun/defogl/blob/main/docs/language.md',
]

/** あたらしく: 11項目を全部 ? で書き出す */
export function newSource(): string {
  const out = ['# かくれんぼ', '', ...HEADER]
  let scene = ''
  for (const s of SHELF) {
    if (s.scene !== scene) {
      scene = s.scene
      out.push('', `## ${scene}`)
    }
    out.push(`- ${s.name}: ?`)
  }
  return `${out.join('\n')}\n`
}
