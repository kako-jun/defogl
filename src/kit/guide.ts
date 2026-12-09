// つぎにやること。画面に依存しない文章づくり

import type { Doc } from '../lang/types'
import { missingForPlay, nothingDecided, reading, shelfItem } from './kakurenbo'

const cut = (text: string) => ([...text].length <= 20 ? text : `${[...text].slice(0, 19).join('')}…`)

export function guideOf(doc: Doc, playing: boolean): string {
  if (playing) {
    const who = reading(doc, 'who')
    const how = reading(doc, 'how')
    const target = who.state === 'value' ? cut(who.text) : 'みんな'
    const action = how.state === 'value' ? cut(how.text) : ''
    return `${target}を さがそう（${action}）。きめなおすと はじめから`
  }
  if (nothingDecided(doc)) return 'おはなしの あなを うめてみよう。ぼやけている所を さわっても いいよ'
  const missing = missingForPlay(doc)
  if (missing.length > 0) {
    // おまかせ・なし は、この試作では選んで見せないので、あそぶ条件を満たさない
    const stuck = missing.find((id) => ['delegate', 'null'].includes(reading(doc, id).state))
    if (stuck) {
      const label = shelfItem(stuck).label
      return reading(doc, stuck).state === 'delegate'
        ? `${label} が おまかせ。この試作では えらんで あげられないので きめてね`
        : `${label} が なし。あそぶには きめてね`
    }
    const names = missing.map((id) => shelfItem(id).label).join('、')
    return `あと ${missing.length}つ きめると あそべるよ: ${names}`
  }
  return 'あそべるよ。[あそぶ] を おしてね。ぼやけた所は あとで きめても いい'
}
