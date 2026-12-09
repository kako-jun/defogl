// つぎにやること(常に表示する)

import { Show } from 'solid-js'
import { missingForPlay, nothingDecided, reading, shelfItem } from '../kit/kakurenbo'
import { shorten } from '../view/shorten'
import { NOT_SAVED } from './files'
import type { AppStore } from './store'

export function guideText(app: AppStore, playing: boolean): string {
  const doc = app.doc()
  if (playing) {
    const who = reading(doc, 'who')
    const how = reading(doc, 'how')
    const target = who.state === 'value' ? shorten(who.text) : 'みんな'
    const action = how.state === 'value' ? shorten(how.text) : ''
    return `${target}を さがそう（${action}）。きめなおすと はじめから`
  }
  if (nothingDecided(doc)) return 'おはなしの あなを うめてみよう。ぼやけている所を さわっても いいよ'
  const missing = missingForPlay(doc)
  if (missing.length > 0) {
    const names = missing.map((id) => shelfItem(id).label).join('、')
    return `あと ${missing.length}つ きめると あそべるよ: ${names}`
  }
  return 'あそべるよ。[あそぶ] を おしてね。ぼやけた所は あとで きめても いい'
}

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
