// つぎにやること(常に表示する)

import { missingForPlay, nothingDecided, reading, shelfItem } from '../kit/kakurenbo'
import type { AppStore } from './store'

export function guideText(app: AppStore, playing: boolean): string {
  const doc = app.doc()
  if (playing) {
    const who = reading(doc, 'who')
    const how = reading(doc, 'how')
    const target = who.state === 'value' ? who.text : 'みんな'
    const action = how.state === 'value' ? how.text : ''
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

export function Guide(props: { text: string }) {
  return (
    <section class="guide" aria-label="つぎにやること">
      <h2>つぎに やること</h2>
      <p data-testid="guide">{props.text}</p>
    </section>
  )
}
