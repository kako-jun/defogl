// しつもん(何かを失う選択): どの選択肢にも「えらぶと」と「かわりに」

import { For, Show } from 'solid-js'
import { choicesFor, isNegated, reading, type ItemId } from '../kit/kakurenbo'
import type { AppStore } from './store'

export function Question(props: { app: AppStore; id: ItemId }) {
  const chosen = (value: string) => {
    const v = reading(props.app.doc(), props.id)
    if (v.state === 'null') return value === 'なし'
    return v.state === 'value' && v.choice === value
  }
  return (
    <ul class="question">
      <For each={choicesFor(props.app.doc(), props.id)}>
        {(choice) => (
          <li>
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
                class="option"
                classList={{ chosen: chosen(choice.value) }}
                aria-pressed={chosen(choice.value)}
                data-value={choice.value}
                onClick={() => props.app.decide(props.id, choice.value)}
              >
                <strong>{choice.label}</strong>
                <span>
                  <span class="trade">えらぶと: {choice.gain}</span>
                  <span class="trade">かわりに: {choice.cost}</span>
                </span>
              </button>
            </Show>
          </li>
        )}
      </For>
    </ul>
  )
}
