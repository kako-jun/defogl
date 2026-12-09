// カード(認識して選ぶ): 「これ」と「ちがう」

import { For, Show, createEffect } from 'solid-js'
import { choicesFor, isNegated, reading, type Choice } from '../kit/kakurenbo'
import { paintCharacter } from '../view/character'
import { readColors } from '../view/colors'
import { lookOf, whoOf } from '../view/scene'
import type { AppStore } from './store'

function Picture(props: { app: AppStore; choice: Choice }) {
  let canvas!: HTMLCanvasElement
  createEffect(() => {
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, 112, 96)
    const look = lookOf({ state: 'value', provisional: false, text: props.choice.value, choice: props.choice.value })
    // 誰がが決まっていなければ、形は出さない
    const who = whoOf(reading(props.app.doc(), 'who'))
    paintCharacter(ctx, { who, look, x: 56, y: 56, r: 32, clipBottom: 96, squashX: 1, squashY: 1 }, readColors())
  })
  return <canvas ref={canvas} width="112" height="96" aria-hidden="true" />
}

export function Cards(props: { app: AppStore }) {
  const chosen = (value: string) => {
    const v = reading(props.app.doc(), 'look')
    return v.state === 'value' && v.choice === value
  }
  return (
    <ul class="cards">
      <For each={choicesFor(props.app.doc(), 'look')}>
        {(choice) => {
          const negated = () => isNegated(props.app.doc(), 'look', choice.value)
          return (
            <li class="card" classList={{ chosen: chosen(choice.value), gray: negated() }} data-value={choice.value}>
              <Picture app={props.app} choice={choice} />
              <p>
                {choice.label}
                <Show when={negated()}>
                  <span class="tag">ちがう</span>
                </Show>
              </p>
              <Show
                when={!negated()}
                fallback={
                  <button type="button" onClick={() => props.app.restore('look', choice.value)}>
                    やっぱり
                  </button>
                }
              >
                <div class="row">
                  <button type="button" aria-pressed={chosen(choice.value)} onClick={() => props.app.decide('look', choice.value)}>
                    これ
                  </button>
                  <button type="button" onClick={() => props.app.negate('look', choice.value)}>
                    ちがう
                  </button>
                </div>
              </Show>
            </li>
          )
        }}
      </For>
    </ul>
  )
}
