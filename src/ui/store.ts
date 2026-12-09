// 画面の状態。正本は .defogl.md の文字列(docs/prototype.md 1章)
// 左で触る → 文字列の該当行が書き換わる → 読み直して描く、の一方向で回す

import { createEffect, createMemo, createSignal } from 'solid-js'
import { itemOf, newSource, reading, shelfItem, type ItemId } from '../kit/kakurenbo'
import { parse, readValue, sameValue } from '../lang/parse'
import { acceptProvisional, addNegation, removeNegation, setValue, writeValue } from '../lang/write'
import { loadBase, loadSaved, save, saveBase } from './files'

/** もどせる手数 */
export const UNDO_LIMIT = 10

export function createAppStore() {
  const [source, setSource] = createSignal(loadSaved() ?? newSource())
  /** このブラウザに残せているか */
  const [saved, setSaved] = createSignal(true)
  createEffect(() => setSaved(save(source())))
  const [base, setBase] = createSignal(loadBase() ?? newSource())
  createEffect(() => saveBase(base()))
  /** ファイル欄の、まだ読み直していない入力を反映する */
  let flusher = () => {}
  const doc = createMemo(() => parse(source()))
  /** いま左で開いている項目 */
  // 同じ項目をもう一度押しても、景色の枠がまた光るように、同じ値でも知らせる
  const [selected, setSelected] = createSignal<ItemId | null>(null, { equals: false })
  const [history, setHistory] = createSignal<string[]>([])
  /** 指で動かしている間は、まとめて1手にする */
  let stroke: 'none' | 'start' | 'moved' = 'none'

  /** 内容を変える。直前の内容は「もどす」で戻せる */
  const commit = (next: string) => {
    if (next === source()) return
    if (stroke !== 'moved') setHistory((h) => [...h, source()].slice(-UNDO_LIMIT))
    if (stroke === 'start') stroke = 'moved'
    setSource(next)
  }

  const where = (id: ItemId) => [shelfItem(id).scene, shelfItem(id).name] as const

  return {
    source,
    doc,
    selected,
    setSelected,
    commit,
    saved,
    registerFlush(fn: () => void) {
      flusher = fn
    },
    flush: () => flusher(),
    /** 本人が いまの内容を触ったか */
    touched: () => source() !== base(),
    /** 別の内容に入れ替える(ひらく・みほん・あたらしく)。入力中でも「もどす」で戻れる */
    load(next: string) {
      flusher()
      const stroking = stroke !== 'none'
      stroke = 'none'
      setSelected(null)
      commit(next)
      setBase(next)
      stroke = stroking ? 'start' : 'none'
    },
    canUndo: () => history().length > 0,
    undo() {
      const last = history().at(-1)
      if (last === undefined) return
      setHistory((h) => h.slice(0, -1))
      setSource(last)
    },
    startStroke: () => {
      stroke = 'start'
    },
    endStroke: () => {
      stroke = 'none'
    },
    /** 値を書く。valueText は書き方どおりの文字 */
    decide(id: ItemId, valueText: string) {
      commit(setValue(source(), ...where(id), valueText))
    },
    /** `違う` を添える。いまの値がそれなら、未定に戻す */
    negate(id: ItemId, valueText: string) {
      let next = source()
      const item = itemOf(doc(), id)
      if (item && sameValue(item.value, readValue(valueText).value)) {
        next = setValue(next, ...where(id), '?')
      }
      commit(addNegation(next, ...where(id), valueText))
    },
    restore(id: ItemId, valueText: string) {
      commit(removeNegation(source(), ...where(id), valueText))
    },
    /** AI の仮置きを認める */
    accept(id: ItemId) {
      commit(acceptProvisional(source(), ...where(id)))
    },
    /** AI の仮置きは違う */
    reject(id: ItemId) {
      const item = itemOf(doc(), id)
      if (!item || reading(doc(), id).state === 'undefined') return
      this.negate(id, writeValue(item.value))
    },
  }
}

export type AppStore = ReturnType<typeof createAppStore>
