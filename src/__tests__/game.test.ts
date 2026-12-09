import { describe, expect, it } from 'vitest'
import { NEXT_SECONDS, act, remaining, startGame, tick, type Game, type Rules } from '../play/game'

const rules: Rules = { count: 3, how: 'tap', then: 'cry', limit: null, end: 'stop' }
const findAll = (game: Game, r: Rules) =>
  [0, 1].reduce((g) => [0, 1, 2, 3, 4, 5].reduce((h, spot) => act(h, r, spot, r.how!, 1), g), game)

describe('遊びの進行', () => {
  it('同じ回数なら同じ場所に隠れる', () => {
    expect(startGame(rules, 4, 0)).toEqual(startGame(rules, 4, 0))
  })
  it('決めた操作だけが効き、全部見つけると終わる', () => {
    const game = startGame(rules, 1, 0)
    expect(act(game, rules, game.friends[0].spot, 'hold', 1)).toBe(game)
    expect(findAll(game, rules).result).toBe('cleared')
  })
  it('にげる子は、2回目で見つかる', () => {
    const r: Rules = { ...rules, count: 1, then: 'flee' }
    const game = startGame(r, 1, 0)
    const fled = act(game, r, game.friends[0].spot, 'tap', 1)
    expect(fled.friends[0].spot).not.toBe(game.friends[0].spot)
    expect(remaining(fled)).toBe(1)
    expect(act(fled, r, fled.friends[0].spot, 'tap', 2).result).toBe('cleared')
  })
  it('時間せいげん', () => {
    const r: Rules = { ...rules, limit: 30 }
    expect(tick(startGame(r, 1, 0), r, 29.9).result).toBe('playing')
    expect(tick(startGame(r, 1, 0), r, 30).result).toBe('timeup')
  })
  it('時間が過ぎた後の操作は、描き直し前でも効かない', () => {
    const r: Rules = { ...rules, limit: 30 }
    const game = startGame(r, 1, 0)
    const late = act(game, r, game.friends[0].spot, 'tap', 30)
    expect(late.result).toBe('timeup')
    expect(remaining(late)).toBe(3)
  })
  it('どうなる が決まった動きでなければ、さわっても見つからない', () => {
    const r: Rules = { ...rules, then: null }
    const game = startGame(r, 1, 0)
    expect(act(game, r, game.friends[0].spot, 'tap', 1)).toBe(game)
  })
  it('ぜんぶ見つけたら: ふえる・もういちど・未定', () => {
    for (const [end, count] of [['more', 4], ['again', 3], [null, 0]] as const) {
      const r: Rules = { ...rules, end }
      const next = tick(findAll(startGame(r, 1, 0), r), r, 1 + NEXT_SECONDS)
      expect(remaining(next)).toBe(count)
    }
  })
})
