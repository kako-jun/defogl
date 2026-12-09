// つぎにやること(常に表示する)

import { Show } from 'solid-js'
import { guideOf } from '../kit/guide'
import { NOT_SAVED } from './files'
import type { AppStore } from './store'

export const guideText = (app: AppStore, playing: boolean) => guideOf(app.doc(), playing)

/** 案内はどの幅でも見えているので、残せないこともここで知らせる */
export function Guide(props: { text: string; saved: boolean }) {
  return (
    <section class="guide" aria-label="つぎにやること">
      <h2>つぎに やること</h2>
      <p data-testid="guide">{props.text}</p>
      <Show when={!props.saved}>
        <p class="warn" role="alert">
          {NOT_SAVED}
        </p>
      </Show>
    </section>
  )
}
