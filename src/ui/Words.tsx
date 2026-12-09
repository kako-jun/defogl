// 浮かぶ言葉。おはなしの穴と、なまえで使う

import { For, Show, createSignal } from 'solid-js'
import { choicesFor, isNegated, itemOf, reading, shelfItem, type ItemId } from '../kit/kakurenbo'
import { sameValue, readValue } from '../lang/parse'
import { writeText } from '../lang/write'
import { NotYet, StateNote } from './common'
import type { AppStore } from './store'

export function Words(props: { app: AppStore; id: ItemId }) {
  const [typing, setTyping] = createSignal<ItemId | null>(null)
  /** 「ちがう」に した言葉を入れようとした */
  const [refused, setRefused] = createSignal('')
  const choices = () => choicesFor(props.app.doc(), props.id)
  /** 候補に無い言葉で「ちがう」に したもの */
  const ownNegated = () =>
    (itemOf(props.app.doc(), props.id)?.negations ?? []).flatMap((n) =>
      n.value.kind === 'text' && !choices().some((c) => sameValue(readValue(c.value).value, n.value))
        ? [n.value.text]
        : [],
    )
  const chosen = (value: string) => {
    const v = reading(props.app.doc(), props.id)
    if (v.state === 'null') return value === 'なし'
    return v.state === 'value' && v.choice === value
  }
  const add = (form: HTMLFormElement) => {
    const word = new FormData(form).get('word')?.toString().trim()
    if (!word) return
    if (isNegated(props.app.doc(), props.id, writeText(word))) {
      setRefused(word)
      return
    }
    setRefused('')
    props.app.decide(props.id, writeText(word))
    setTyping(null)
  }
  return (
    <div class="words-box" data-testid={`words-${props.id}`}>
      <StateNote app={props.app} id={props.id} />
      <div class="words">
        <For each={choices()}>
          {(choice, i) => (
            <Show
              when={!isNegated(props.app.doc(), props.id, choice.value)}
              fallback={
                <div class="negated">
                  <span class="tag">ちがう</span>
                  <span>{choice.label}</span>
                  <button type="button" onClick={() => props.app.restore(props.id, choice.value)}>
                    やっぱり
                  </button>
                </div>
              }
            >
              <button
                type="button"
                class="word"
                classList={{ chosen: chosen(choice.value) }}
                aria-pressed={chosen(choice.value)}
                data-value={choice.value}
                onClick={() => props.app.decide(props.id, choice.value)}
              >
                <span class="pill" style={{ 'animation-delay': `${-i() * 1.3}s` }}>
                  {choice.label}
                </span>
                <Show when={choice.gain}>
                  <span class="trade">
                    えらぶと: {choice.gain}
                    <br />
                    かわりに: {choice.cost}
                  </span>
                </Show>
              </button>
            </Show>
          )}
        </For>
        <For each={ownNegated()}>
          {(word) => (
            <div class="negated">
              <span class="tag">ちがう</span>
              <span>{word}</span>
              <button
                type="button"
                onClick={() => {
                  setRefused('')
                  props.app.restore(props.id, writeText(word))
                }}
              >
                やっぱり
              </button>
            </div>
          )}
        </For>
        <Show when={shelfItem(props.id).custom}>
          <button type="button" class="word" onClick={() => setTyping(props.id)}>
            <span class="pill">じぶんのことば</span>
          </button>
        </Show>
      </div>
      <Show when={typing() === props.id}>
        <form
          class="row"
          onSubmit={(e) => {
            e.preventDefault()
            add(e.currentTarget)
          }}
        >
          <input name="word" type="text" maxlength="20" aria-label="じぶんのことば" autocomplete="off" />
          <button type="submit">いれる</button>
        </form>
      </Show>
      <Show when={refused()}>
        <p class="note" role="alert">
          「{refused()}」は ちがう に した ことばです。「やっぱり」で もどすまで えらべません
        </p>
      </Show>
      <NotYet app={props.app} id={props.id} />
    </div>
  )
}
