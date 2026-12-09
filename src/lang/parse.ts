// 文字列 → 文書。上から1行ずつ種類に分けて読み、元の行はそのまま保持する(docs/language.md 3章)

import type { Axis, Doc, Item, Line, ReadValue } from './types'

/** 項目の行と添えの行。区切りは「半角の : と空白」か全角の ： */
export const ITEM_LINE = /^(- )([^:：]+?)(: |：\s*|:$)(.*)$/
export const ATTR_LINE = /^( {2}- )([^:：]+?)(: |：\s*|:$)(.*)$/

const SCALE = /^(.*?)\s*(?:→|->)\s*(.*?)\s+(\d+(?:\.\d{1,2})?)$/

function readAxis(text: string): Axis | null {
  const m = SCALE.exec(text)
  if (!m) return null
  const [, left, right, num] = m
  const at = Number(num)
  if (!left || !right || /→|->/.test(left + right) || at > 1) return null
  return { left, right, at }
}

/** `:` の後ろの文字を読む(docs/language.md 3.2 の順) */
export function readValue(input: string): ReadValue {
  const text = input.trim()
  // 空の値は、書かれていないのと同じ
  if (text === '') return { value: { kind: 'undefined', memo: '' }, provisional: false }
  const undef = /^[?？](?:\s+(.*))?$/.exec(text)
  if (undef) return { value: { kind: 'undefined', memo: undef[1]?.trim() ?? '' }, provisional: false }
  if (text === 'なし') return { value: { kind: 'null' }, provisional: false }
  if (text === 'おまかせ') return { value: { kind: 'delegate' }, provisional: false }
  return readBody(text)
}

/** 3.2 の 3〜6 */
function readBody(text: string): ReadValue {
  if (/^[~～]/.test(text)) {
    // `~` の後ろは 2〜6 で読む。`~なし` は仮の null、文字の「なし」は `~「なし」`
    const rest = text.slice(1).trim()
    if (rest === 'なし') return { value: { kind: 'null' }, provisional: true }
    if (rest === 'おまかせ') return { value: { kind: 'delegate' }, provisional: true }
    return { value: readBody(rest).value, provisional: true }
  }
  if (text.length >= 2 && text.startsWith('「') && text.endsWith('」')) {
    return { value: { kind: 'text', text: text.slice(1, -1), broken: false }, provisional: false }
  }
  const parts = text.split(' × ')
  if (parts.length <= 2) {
    const axes = parts.map((p) => readAxis(p.trim()))
    if (axes.every((a): a is Axis => a !== null)) {
      return { value: { kind: 'scale', axes }, provisional: false }
    }
  }
  return { value: { kind: 'text', text, broken: /→|->/.test(text) }, provisional: false }
}

const BROKEN = '形が くずれているので、文字として 読みました'

export function parse(source: string): Doc {
  const lines: Line[] = []
  const items: Item[] = []
  let title: string | null = null
  let version: string | null = null
  let scene: string | null = null
  let current: number | null = null
  // 頭書きは、名前の直後の引用(間の空行は許す)
  let headerOpen = false

  source.split('\n').forEach((raw, index) => {
    // 行末の CR と先頭の BOM は、読むときだけ除く(raw には残る)
    const text = raw.replace(/\r$/, '').replace(index === 0 ? /^﻿/ : /^$/, '')
    const line: Line = { raw, kind: 'memo' }
    lines.push(line)

    if (text.trim() === '') {
      line.kind = 'blank'
      return
    }
    if (headerOpen && text.startsWith('>')) {
      line.kind = 'header'
      version ??= /DEFOGL (\d+(?:\.\d+)*)/.exec(text)?.[1] ?? null
      return
    }
    headerOpen = false

    if (text.startsWith('# ')) {
      if (title === null) {
        line.kind = 'title'
        title = text.slice(2).trim()
        headerOpen = true
      } else {
        line.problem = '名前は 1つだけです'
      }
      return
    }
    if (text.startsWith('## ')) {
      line.kind = 'scene'
      scene = text.slice(3).trim()
      current = null
      return
    }

    const item = ITEM_LINE.exec(text)
    if (item) {
      const name = item[2].trim()
      const read = readValue(item[4])
      line.kind = 'item'
      line.item = items.length
      if (items.some((i) => i.scene === scene && i.name === name)) {
        line.problem = '同じ場面に 同じ項目が あります'
      } else if (read.value.kind === 'text' && read.value.broken) {
        line.problem = BROKEN
      }
      current = items.length
      items.push({ scene, name, line: index, negations: [], ...read })
      return
    }

    const attr = ATTR_LINE.exec(text)
    if (attr && current !== null) {
      line.kind = 'attr'
      line.item = current
      if (attr[2].trim() === '違う') {
        const read = readValue(attr[4])
        items[current].negations.push({ line: index, ...read })
        if (read.value.kind === 'text' && read.value.broken) line.problem = BROKEN
      }
      return
    }

    // どれでもない行はメモ。箇条書きの形なのに読めないものは知らせる
    if (/^\s*-/.test(text) && !/^-{3,}\s*$/.test(text)) line.problem = '読めない 行です'
  })

  return { lines, title, version, items }
}

/** 項目は「場面名 + 項目名」で特定する(重なった場合は最初のもの) */
export function findItem(doc: Doc, scene: string | null, name: string): Item | undefined {
  return doc.items.find((i) => i.scene === scene && i.name === name)
}
