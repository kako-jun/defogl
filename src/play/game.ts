// 遊びの進行(見つけた数、時間、終わり)。時刻と乱数の種を引数で受け取る純粋な関数

import { SPOT_COUNT, reading } from '../kit/kakurenbo'
import type { Doc } from '../lang/types'
import { seeded, shuffled } from '../view/random'

export type Action = 'tap' | 'hold' | 'stroke'
export type Then = 'cry' | 'flee' | 'glow'
export type End = 'again' | 'stop' | 'more'

/** 決めた所だけが働く。null は働かない */
export interface Rules {
  count: number
  how: Action | null
  then: Then | null
  /** 時間せいげん(秒) */
  limit: number | null
  end: End | null
}

export interface Friend {
  id: number
  spot: number
  foundAt: number | null
  /** にげたときの、元の場所と時刻 */
  fled: { from: number; at: number } | null
  touchedAt: number | null
}

export interface Game {
  /** 何回目の遊びか。隠れる場所を決める種 */
  play: number
  startedAt: number
  friends: Friend[]
  /** 「つぎは 1ぴき ふえる」で増えた数 */
  extra: number
  result: 'playing' | 'cleared' | 'timeup'
  endedAt: number | null
}

/** 全部見つけてから、次が始まるまでの秒数 */
export const NEXT_SECONDS = 2.5

const HOW: Record<string, Action> = { さわる: 'tap', 'ながく おす': 'hold', なでる: 'stroke' }
const THEN: Record<string, Then> = { 鳴いて出てくる: 'cry', 'にげて べつの場所に かくれる': 'flee', 'その場で ひかる': 'glow' }
const END: Record<string, End> = { 'もういちど かくれる': 'again', おしまい: 'stop', 'つぎは 1ぴき ふえる': 'more' }
const LIMIT: Record<string, number> = { '30びょう': 30, '60びょう': 60 }

export function rulesOf(doc: Doc): Rules {
  const pick = <T>(id: 'how' | 'then' | 'end' | 'time', table: Record<string, T>): T | null => {
    const r = reading(doc, id)
    return r.state === 'value' && r.choice ? (table[r.choice] ?? null) : null
  }
  const count = reading(doc, 'count')
  return {
    count: count.state === 'value' ? (count.count ?? 0) : 0,
    how: pick('how', HOW),
    then: pick('then', THEN),
    limit: pick('time', LIMIT),
    end: pick('end', END),
  }
}

export function startGame(rules: Rules, play: number, now: number, extra = 0): Game {
  const count = rules.count > 0 ? Math.min(SPOT_COUNT, rules.count + extra) : 0
  const friends = shuffled([...Array(SPOT_COUNT).keys()], seeded(play))
    .slice(0, count)
    .map((spot, id): Friend => ({ id, spot, foundAt: null, fled: null, touchedAt: null }))
  return { play, startedAt: now, friends, extra, result: 'playing', endedAt: null }
}

export const remaining = (game: Game) => game.friends.filter((f) => f.foundAt === null).length

/** 逃げる先。誰もいない場所、無ければ見つかった子しかいない場所、それも無ければその場 */
function hideAgain(game: Game, friend: Friend): number {
  const spots = [...Array(SPOT_COUNT).keys()].filter((s) => s !== friend.spot)
  const empty = spots.filter((s) => !game.friends.some((f) => f.spot === s))
  const open = empty.length > 0 ? empty : spots.filter((s) => !game.friends.some((f) => f.spot === s && f.foundAt === null))
  if (open.length === 0) return friend.spot
  return shuffled(open, seeded(game.play * 31 + friend.id))[0]
}

/** 隠れ場所に対して操作する */
export function act(game: Game, rules: Rules, spot: number, action: Action, now: number): Game {
  if (game.result !== 'playing') return game
  // 描き直し(tick)を待たずに、時間が過ぎていれば操作は効かない
  if (rules.limit !== null && now - game.startedAt >= rules.limit) return tick(game, rules, now)
  // どうすると・どうなる が決まった動きでなければ、見つかった扱いにしない
  if (action !== rules.how || rules.then === null) return game
  const target = game.friends.find((f) => f.spot === spot && f.foundAt === null)
  if (!target) return game
  const next: Friend =
    rules.then === 'flee' && !target.fled
      ? { ...target, spot: hideAgain(game, target), fled: { from: target.spot, at: now }, touchedAt: now }
      : { ...target, foundAt: now, touchedAt: now }
  const friends = game.friends.map((f) => (f.id === target.id ? next : f))
  const cleared = friends.every((f) => f.foundAt !== null)
  return { ...game, friends, result: cleared ? 'cleared' : 'playing', endedAt: cleared ? now : null }
}

/** 時間を進める。時間切れと、全部見つけた後の「もういちど」「ふえる」 */
export function tick(game: Game, rules: Rules, now: number): Game {
  if (game.result === 'playing' && rules.limit !== null && now - game.startedAt >= rules.limit) {
    return { ...game, result: 'timeup', endedAt: now }
  }
  if (game.result === 'cleared' && (rules.end === 'again' || rules.end === 'more') && now - game.endedAt! >= NEXT_SECONDS) {
    return startGame(rules, game.play + 1, now, game.extra + (rules.end === 'more' ? 1 : 0))
  }
  return game
}
