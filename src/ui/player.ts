// 遊びの状態を画面につなぐ。決めなおすと、遊びは最初から

import { createEffect, createSignal, on, untrack } from 'solid-js'
import { canPlay, reading } from '../kit/kakurenbo'
import type { Doc } from '../lang/types'
import { act, rulesOf, startGame, tick, type Action, type Game } from '../play/game'
import { shorten } from '../view/shorten'
import type { AppStore } from './store'

const now = () => performance.now() / 1000

export function createPlayer(app: AppStore) {
  const [game, setGame] = createSignal<Game | null>(null)
  /** 遊んだ回数。隠れる場所を決める種 */
  let plays = 0
  const start = () => setGame(startGame(rulesOf(app.doc()), ++plays, now()))

  createEffect(
    on(
      app.source,
      () => {
        if (!untrack(game)) return
        if (canPlay(app.doc())) start()
        else setGame(null)
      },
      { defer: true },
    ),
  )

  return {
    game,
    start,
    stop: () => setGame(null),
    act(spot: number, action: Action) {
      setGame((g) => g && act(g, rulesOf(app.doc()), spot, action, now()))
    },
    tick(time: number) {
      setGame((g) => g && tick(g, rulesOf(app.doc()), time))
    },
  }
}

export type Player = ReturnType<typeof createPlayer>

/** プレビューの下に出す遊び方 */
export function howToPlay(doc: Doc, game: Game): string {
  if (game.result === 'timeup') return 'じかんぎれ。[やめる] を おすと もどるよ'
  const rules = rulesOf(doc)
  if (game.result === 'cleared') {
    return rules.end === 'again' || rules.end === 'more' ? 'つぎが はじまるよ' : '[やめる] を おすと もどるよ'
  }
  const word = (id: 'how' | 'count' | 'then') => {
    const r = reading(doc, id)
    return r.state === 'value' ? shorten(r.text) : ''
  }
  if (rules.count === 0) return `何びき「${word('count')}」は この試作では うごかせないよ`
  if (rules.then === null) return `どうなる「${word('then')}」は この試作では うごかせないよ`
  const how = reading(doc, 'how')
  const mark = how.state === 'value' && how.provisional ? '（かり）' : ''
  if (rules.how === 'tap') return `あそびかた${mark}: かくれ場所を さわる`
  if (rules.how === 'hold') return `あそびかた${mark}: かくれ場所を ながく おす`
  if (rules.how === 'stroke') return `あそびかた${mark}: かくれ場所を なでる（おしたまま ゆびを うごかす）`
  return `どうすると「${word('how')}」は この試作では うごかせないよ`
}
