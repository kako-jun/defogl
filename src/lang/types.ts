// DEFOGL の文書の型。書き方の正本は docs/language.md。画面に依存しない(DOM を使わない)。

/** 連続値の1軸: `左→右 数` */
export interface Axis {
  left: string
  right: string
  at: number
}

/** 本体の値(仮置きの `~` を除いた部分) */
export type Value =
  | { kind: 'undefined'; memo: string }
  | { kind: 'null' }
  | { kind: 'delegate' }
  | { kind: 'text'; text: string; broken: boolean }
  | { kind: 'scale'; axes: Axis[] }

export interface ReadValue {
  value: Value
  /** AI の仮置き(`~`) */
  provisional: boolean
}

export interface Negation extends ReadValue {
  line: number
}

export interface Item extends ReadValue {
  /** 場面名。場面より前に書いた項目は null(全体) */
  scene: string | null
  name: string
  line: number
  negations: Negation[]
}

export type LineKind = 'title' | 'header' | 'scene' | 'item' | 'attr' | 'memo' | 'blank'

export interface Line {
  /** 元の行そのまま(改行は含まない) */
  raw: string
  kind: LineKind
  /** 読めなかった・形が崩れている理由。あれば印を付ける */
  problem?: string
  /** item と attr の行が属する項目(items の添字) */
  item?: number
}

export interface Doc {
  lines: Line[]
  title: string | null
  version: string | null
  items: Item[]
  /** 閉じていないコードの囲みが始まる行 */
  openFence: number | null
}
