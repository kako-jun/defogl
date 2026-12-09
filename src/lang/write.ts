// 項目を1つ変える → 該当行だけ書き換えた文字列。他の行は1文字も変えない(docs/language.md 3.5)

import { ATTR_LINE, ITEM_LINE, findItem, parse, readValue } from './parse'
import type { Axis, Doc, Value } from './types'

/** 文書をそのまま文字列に戻す */
export function serialize(doc: Doc): string {
  return doc.lines.map((l) => l.raw).join('\n')
}

/** 文字を値にする。記号と読み違えられる形は「」で囲む */
export function writeText(input: string): string {
  const text = input.replace(/[\r\n]+/g, ' ').trim()
  const { value, provisional } = readValue(text)
  const plain = !provisional && value.kind === 'text' && !value.broken && value.text === text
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

/** 項目の行を足す場所が無いときは、場面ごと末尾に足す */
function insertItem(source: string, scene: string | null, name: string, valueText: string): string {
  const doc = parse(source)
  const lines = doc.lines.map((l) => l.raw)
  const newLine = `- ${name}: ${valueText}`
  let current: string | null = null
  let after = -1
  doc.lines.forEach((l, i) => {
    if (l.kind === 'scene') current = l.raw.replace(/\r$/, '').slice(3).trim()
    if (current === scene && (l.kind === 'scene' || l.kind === 'item' || l.kind === 'attr')) after = i
  })
  if (after >= 0) {
    lines.splice(after + 1, 0, newLine + eolOf(lines[after]))
    return lines.join('\n')
  }
  if (scene === null) {
    const firstScene = doc.lines.findIndex((l) => l.kind === 'scene')
    const at = firstScene >= 0 ? firstScene : lines.length
    lines.splice(at, 0, newLine, '')
    return lines.join('\n')
  }
  const body = source === '' || source.endsWith('\n') ? source : `${source}\n`
  const gap = body === '' || body.endsWith('\n\n') ? '' : '\n'
  return `${body}${gap}## ${scene}\n${newLine}\n`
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
  const target = JSON.stringify(readValue(valueText).value)
  if (item.negations.some((n) => JSON.stringify(n.value) === target)) return next
  const lines = doc.lines.map((l) => l.raw)
  const index = doc.items.indexOf(item)
  let last = item.line
  doc.lines.forEach((l, i) => {
    if (l.kind === 'attr' && l.item === index) last = i
  })
  lines.splice(last + 1, 0, `  - 違う: ${valueText}${eolOf(lines[item.line])}`)
  return lines.join('\n')
}

/** その値の `違う` の行を消す */
export function removeNegation(source: string, scene: string | null, name: string, valueText: string): string {
  const doc = parse(source)
  const item = findItem(doc, scene, name)
  if (!item) return source
  const target = JSON.stringify(readValue(valueText).value)
  const drop = new Set(
    item.negations
      .filter((n) => JSON.stringify(n.value) === target && ATTR_LINE.test(doc.lines[n.line].raw.replace(/\r$/, '')))
      .map((n) => n.line),
  )
  return doc.lines
    .filter((_, i) => !drop.has(i))
    .map((l) => l.raw)
    .join('\n')
}
