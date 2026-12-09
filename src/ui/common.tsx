// 決める欄で共通に使う部品

import { Show } from 'solid-js'
import { itemOf, reading, type ItemId } from '../kit/kakurenbo'
import { writeValue } from '../lang/write'
import type { AppStore } from './store'

/** どの項目にも付ける「まだ きめない」 */
export function NotYet(props: { app: AppStore; id: ItemId }) {
  return (
    <button type="button" class="not-yet" onClick={() => props.app.decide(props.id, '?')}>
      まだ きめない
    </button>
  )
}

/** いまの状態の知らせ(AI の仮置き・おまかせ・わからない・じぶんのことば) */
export function StateNote(props: { app: AppStore; id: ItemId }) {
  const value = () => reading(props.app.doc(), props.id)
  const written = () => {
    const item = itemOf(props.app.doc(), props.id)
    return item ? writeValue(item.value) : '?'
  }
  const memo = () => {
    const v = value()
    return v.state === 'undefined' ? v.memo : ''
  }
  const provisional = () => {
    const v = value()
    return (v.state === 'value' || v.state === 'delegate') && v.provisional
  }
  const own = () => {
    const v = value()
    return v.state === 'value' && !v.choice && !v.at ? v.text : null
  }
  return (
    <>
      <Show when={provisional()}>
        <div class="provisional">
          <p>AI が かりに いれた: {written()}</p>
          <div class="row">
            <button type="button" class="primary" onClick={() => props.app.accept(props.id)}>
              みとめる
            </button>
            <button type="button" onClick={() => props.app.reject(props.id)}>
              ちがう
            </button>
            <NotYet app={props.app} id={props.id} />
          </div>
        </div>
      </Show>
      <Show when={value().state === 'delegate'}>
        <p class="note">おまかせ に なっています</p>
      </Show>
      <Show when={memo()}>
        <p class="note">まだ きめていない（{memo() === '分からない' ? 'わからない' : memo()}）</p>
      </Show>
      <Show when={own()}>
        <p class="note">いまの ことば: {own()}</p>
      </Show>
    </>
  )
}
