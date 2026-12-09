// 画面の状態。正本は .defogl.md の文字列(docs/prototype.md 1章)

import { createMemo, createSignal } from 'solid-js'
import { newSource, type ItemId } from '../kit/kakurenbo'
import { parse } from '../lang/parse'

export function createAppStore() {
  const [source, setSource] = createSignal(newSource())
  const doc = createMemo(() => parse(source()))
  /** いま左で開いている項目 */
  const [selected, setSelected] = createSignal<ItemId | null>(null)

  return { source, setSource, doc, selected, setSelected }
}

export type AppStore = ReturnType<typeof createAppStore>
