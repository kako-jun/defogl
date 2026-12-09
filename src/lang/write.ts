// 項目を1つ変える → 該当行だけ書き換えた文字列。他の行は1文字も変えない(docs/language.md 3.5)

import { ATTR_LINE, ITEM_LINE, findItem, parse, readValue, sameValue } from './parse'
import type { Axis, Doc, Value } from './types'

/** 文書をそのまま文字列に戻す */
export function serialize(doc: Doc): string {
  return doc.lines.map((l) => l.raw).join('\n')
}

/** 文字を値にする。記号と読み違えられる形は「」で囲む */
export function writeText(input: string): string {
  const text = input.replace(/[\r\n]+/g, ' ').trim()
  const { value, provisional } = readValue(text)
  // `?` と `~` で始まる文字は、読み違えられないように いつも「」で囲む
  const plain = !provisional && value.kind === 'text' && !value.broken && value.text === text && !/^[?？~～]/.test(text)
  return plain ? text : `「${text}」`
}

/** 連続値。数は2桁に丸める */
export function writeScale(axes: Axis[]): string {
  return axes
    .map((a) => `${a.left}→${a.right} ${Number(Math.min(1, Math.max(0, a.at)).toFixed(2))}`)
    .join(' × ')
}

/** 読んだ値を、書き方どおりの文字に戻す */
export function writeValue(value: Value): string {
  switch (value.kind) {
    case 'undefined':
      return value.memo ? `? ${value.memo}` : '?'
    case 'null':
      return 'なし'
    case 'delegate':
      return 'おまかせ'
    case 'scale':
      return writeScale(value.axes)
    case 'text':
      return writeText(value.text)
  }
}

const eolOf = (raw: string) => (raw.endsWith('\r') ? '\r' : '')

const BOM = '\uFEFF'

/** 入力欄に出す形(BOM なし・改行は LF) */
export const editorText = (source: string) => source.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')

/** 入力欄で書き換えた文字に、元の BOM と改行の形を戻す。変えていない行は元のまま */
export function restoreEol(original: string, edited: string): string {
  const bom = original.startsWith(BOM) ? BOM : ''
  const before = original.slice(bom.length).split('\n')
  const after = editorText(edited).split('\n')
  const plain = before.map((l) => l.replace(/\r$/, ''))
  const limit = Math.min(plain.length, after.length)
  let head = 0
  while (head < limit && plain[head] === after[head]) head++
  let tail = 0
  while (tail < limit - head && plain[plain.length - 1 - tail] === after[after.length - 1 - tail]) tail++
  const cr = original.includes('\r\n') ? '\r' : ''
  const lines = after.map((line, i) => {
    const old = i < head ? i : i >= after.length - tail ? before.length - (after.length - i) : -1
    // 最後の行は改行が付かない
    if (i === after.length - 1) return old === before.length - 1 ? before[old] : line
    return old >= 0 && old < before.length - 1 ? before[old] : line + cr
  })
  return bom + lines.join('\n')
}

/** at の位置に行を足す。改行の形は、直前の行(無ければ文書)に合わせる */
function insertLines(lines: string[], at: number, added: string[]): string {
  const out = [...lines]
  const ended = out.slice(0, -1)
  const common = ended.some((l) => l.endsWith('\r')) ? '\r' : ''
  const cr = at > 0 && at < out.length ? eolOf(out[at - 1]) : common
  const rows = added.map((line, i) => (at === out.length && i === added.length - 1 ? line : line + cr))
  if (at === out.length && at > 0) out[at - 1] = out[at - 1].replace(/\r$/, '') + cr
  // BOM はいつも先頭に置く
  if (at === 0 && out[0]?.startsWith(BOM)) {
    out[0] = out[0].slice(1)
    rows[0] = BOM + rows[0]
  }
  out.splice(at, 0, ...rows)
  return out.join('\n')
}

/** 項目の行を足す場所が無いときは、場面ごと末尾に足す */
function insertItem(source: string, scene: string | null, name: string, valueText: string): string {
  const doc = parse(source)
  const lines = doc.lines.map((l) => l.raw)
  const newLine = `- ${name}: ${valueText}`
  let current: string | null = null
  let after = -1
  doc.lines.forEach((l, i) => {
    if (l.kind === 'scene') current = l.raw.replace(/^\uFEFF/, '').replace(/\r$/, '').slice(3).trim()
    if (current === scene && (l.kind === 'scene' || l.kind === 'item' || l.kind === 'attr')) after = i
  })
  if (after >= 0) return insertLines(lines, after + 1, [newLine])
  if (scene === null) {
    const firstScene = doc.lines.findIndex((l) => l.kind === 'scene')
    const at = firstScene >= 0 ? firstScene : (doc.openFence ?? lines.length)
    return insertLines(lines, at, [newLine, ''])
  }
  // 閉じていないコードの囲みの後ろに足すと読めないので、囲みの前に足す
  if (doc.openFence !== null) return insertLines(lines, doc.openFence, [`## ${scene}`, newLine, ''])
  const eol = source.includes('\r\n') ? '\r\n' : '\n'
  const body = source === '' || source.endsWith('\n') ? source : `${source}${eol}`
  const gap = body === '' || /\n\r?\n$/.test(body) ? '' : eol
  return `${body}${gap}## ${scene}${eol}${newLine}${eol}`
}

/** 項目の値を書き換える。valueText は書き方どおりの文字(`?`、`~3`、`ねこ` など) */
export function setValue(source: string, scene: string | null, name: string, valueText: string): string {
  const doc = parse(source)
  const item = findItem(doc, scene, name)
  if (!item) return insertItem(source, scene, name, valueText)
  const lines = doc.lines.map((l) => l.raw)
  const raw = lines[item.line]
  const body = raw.replace(/\r$/, '')
  const m = ITEM_LINE.exec(body.replace(/^﻿/, ''))!
  const prefix = body.slice(0, body.length - m[4].length)
  const separator = m[3] === ':' ? ' ' : ''
  lines[item.line] = prefix + separator + valueText + eolOf(raw)
  return lines.join('\n')
}

/** `~` を外して値にする(本人が認めたときだけ) */
export function acceptProvisional(source: string, scene: string | null, name: string): string {
  const item = findItem(parse(source), scene, name)
  if (!item?.provisional) return source
  const raw = source.split('\n')[item.line].replace(/\r$/, '')
  const written = ITEM_LINE.exec(raw.replace(/^﻿/, ''))![4].trim()
  return setValue(source, scene, name, written.replace(/^([~～]\s*)+/, ''))
}

/** 項目の下に `違う` を足す */
export function addNegation(source: string, scene: string | null, name: string, valueText: string): string {
  let next = source
  if (!findItem(parse(next), scene, name)) next = insertItem(next, scene, name, '?')
  const doc = parse(next)
  const item = findItem(doc, scene, name)!
  const target = readValue(valueText).value
  if (item.negations.some((n) => sameValue(n.value, target))) return next
  const lines = doc.lines.map((l) => l.raw)
  const index = doc.items.indexOf(item)
  let last = item.line
  doc.lines.forEach((l, i) => {
    if (l.kind === 'attr' && l.item === index) last = i
  })
  return insertLines(lines, last + 1, [`  - 違う: ${valueText}`])
}

/** その値の `違う` の行を消す */
export function removeNegation(source: string, scene: string | null, name: string, valueText: string): string {
  const doc = parse(source)
  const item = findItem(doc, scene, name)
  if (!item) return source
  const target = readValue(valueText).value
  const drop = new Set(
    item.negations
      .filter((n) => sameValue(n.value, target) && ATTR_LINE.test(doc.lines[n.line].raw.replace(/\r$/, '')))
      .map((n) => n.line),
  )
  const lines = doc.lines.map((l) => l.raw)
  const kept = lines.filter((_, i) => !drop.has(i))
  // 最後の行を消したら、その前の行の CR は残さない
  if (drop.has(lines.length - 1) && kept.length > 0) kept[kept.length - 1] = kept.at(-1)!.replace(/\r$/, '')
  return kept.join('\n')
}
