import { describe, expect, it } from 'vitest'
import { SHELF, newSource, shelfItem, type ItemId } from '../kit/kakurenbo'
import { parse } from '../lang/parse'
import { addNegation, setValue } from '../lang/write'
import { buildScene, describeScene, labelled, type Draw } from '../view/scene'
import { act, rulesOf, startGame } from '../play/game'
import example from '../../examples/kakureru-neko.defogl.md?raw'

const options = { time: 1.25, seed: 1 }
const set = (source: string, id: ItemId, value: string) =>
  setValue(source, shelfItem(id).scene, shelfItem(id).name, value)
const scene = (source: string) => buildScene(parse(source), options)
const of = (draws: Draw[], item: ItemId) => draws.filter((d) => d.item === item)
const types = (draws: Draw[], item: ItemId) => of(draws, item).map((d) => d.type)
const peeking = (draws: Draw[]) => draws.filter((d) => d.type === 'character' && d.clipBottom !== undefined)
const labelTexts = (draws: Draw[]) => draws.flatMap((d) => (d.type === 'label' ? [d.text] : []))

const decided: [ItemId, string][] = [
  ['who', 'ねこ'], ['name', 'たま'], ['where', '草むら'], ['count', '3'], ['look', 'しろ'], ['time', '30びょう'],
  ['motion', 'ゆっくり→すばやい 0.5 × じっと→うろうろ 0.5'], ['how', 'さわる'], ['then', '鳴いて出てくる'],
  ['feel', 'かたい→やわらかい 0.5'], ['end', 'おしまい'],
]
const all = (values: [ItemId, string][]) => values.reduce((s, [id, v]) => set(s, id, v), newSource())

describe('描く物の一覧', () => {
  it('何も決めていないときの札は3つだけで、もや・破線・札がそろう', () => {
    const { draws } = scene(newSource())
    expect(labelTexts(draws)).toEqual(['どこに？', '誰が？', '何びき？'])
    for (const id of ['who', 'where', 'count'] as const) {
      expect(types(draws, id)).toEqual(expect.arrayContaining(['fog', 'dashed', 'label']))
    }
    // 形の無い項目は景色に出さない
    for (const id of ['name', 'look', 'time', 'motion', 'how', 'then', 'feel', 'end'] as const) {
      expect(of(draws, id)).toEqual([])
    }
    expect(draws.some((d) => d.type === 'character')).toBe(false)
  })
  it('決めると、次に景色が変わる項目へ札が移る。見た目と動きは、誰かがいるときだけ', () => {
    expect(labelled(parse(newSource()))).toEqual(['who', 'where', 'count'])
    expect(labelled(parse(all([['where', 'はこ'], ['count', '1']])))).toEqual(['who'])
    expect(labelled(parse(all([['who', 'ねこ']])))).toEqual(['where', 'count', 'look'])
    expect(labelled(parse(all([['who', 'ねこ'], ['where', 'はこ'], ['count', '1']])))).toEqual(['look', 'motion'])
  })
  it('全部決めると、札も破線もなくなり、値の箱は残らない', () => {
    const { draws } = scene(all(decided))
    for (const type of ['label', 'dashed', 'fog', 'haze', 'panel']) expect(draws.map((d) => d.type)).not.toContain(type)
    expect(draws.map((d) => d.type)).toEqual(expect.arrayContaining(['character', 'spot', 'clock', 'hand', 'bubble']))
  })
  it('null の項目には何も出ない', () => {
    const built = scene(all(SHELF.map((s) => [s.id, 'なし'])))
    expect(built.draws).toEqual([])
    expect(built.regions).toEqual([])
    expect(of(scene(set(newSource(), 'time', '~なし')).draws, 'time')).toEqual([])
  })
  it('仮置きには、縞と「かり」の札と破線', () => {
    const { draws } = scene(example)
    expect(types(draws, 'count')).toEqual(expect.arrayContaining(['stripes', 'dashed', 'label']))
    expect(of(draws, 'count').some((d) => d.type === 'label' && d.text === 'かり')).toBe(true)
    expect(peeking(draws)).toHaveLength(3)
  })
  it('おまかせ は文字の札だけ', () => {
    expect(types(scene(set(newSource(), 'who', 'おまかせ')).draws, 'who')).toEqual(['label'])
  })
  it('じぶんのことばは名札で、似た絵で代用しない', () => {
    const { draws } = scene(set(newSource(), 'who', 'りゅう'))
    expect(types(draws, 'who')).toEqual(['tag'])
  })
  it('誰がが未定のとき、もやの大きさは候補や 違う によらず同じ', () => {
    const sources = [
      newSource(),
      addNegation(newSource(), 'はじまり', '誰が', 'ねこ'),
      set(newSource(), 'look', 'しろ'),
      set(newSource(), 'where', 'はこ'),
    ]
    const fogs = sources.map((s) => of(scene(s).draws, 'who').filter((d) => d.type === 'fog'))
    expect(new Set(fogs.map((f) => JSON.stringify(f.map((d) => d.rect)))).size).toBe(1)
    expect(fogs[2][0]).toMatchObject({ tint: 'white' })
    expect(scene(sources[1]).draws).toEqual(scene(sources[0]).draws)
  })
  it('同じファイル・同じ種・同じ時刻なら同じ一覧', () => {
    expect(scene(example)).toEqual(scene(example))
    expect(scene(newSource())).toEqual(scene(newSource()))
  })
  it('何びき を 5 にすると 5匹になり、影の群れは消える', () => {
    const { draws } = scene(all([['who', 'ねこ'], ['count', '5']]))
    expect(peeking(draws)).toHaveLength(5)
    expect(draws.some((d) => d.type === 'shadows')).toBe(false)
  })
  it('誰がが未定でも見た目の仮置きに印。どうすると・なまえの印は押せる', () => {
    expect(types(scene(set(newSource(), 'look', '~しろ')).draws, 'look')).toEqual(['stripes', 'dashed', 'label'])
    const built = scene(all([['how', '~さわる'], ['name', '~たま']]))
    expect(types(built.draws, 'how')).toEqual(expect.arrayContaining(['stripes', 'dashed', 'label']))
    expect(built.regions.map((r) => r.item)).toEqual(expect.arrayContaining(['how', 'name']))
  })
  it('遊んでいる間も、仮置きから来た子には「かり」', () => {
    const doc = parse(all([['who', '~ねこ'], ['where', 'はこ'], ['count', '1'], ['how', 'さわる'], ['then', '鳴いて出てくる']]))
    const rules = rulesOf(doc)
    const start = startGame(rules, 1, 0)
    const game = act(start, rules, start.friends[0].spot, 'tap', 1)
    const draws = buildScene(doc, { ...options, game }).draws
    expect(types(draws, 'who')).toEqual(expect.arrayContaining(['character', 'stripes', 'label']))
  })
  it('わからない と おまかせ の札', () => {
    const unsure = all([['who', 'ねこ'], ['where', 'はこ'], ['count', '1'], ['look', '? 分からない']])
    expect(labelTexts(scene(unsure).draws)).toContain('わからない')
    const ids = SHELF.map((s) => s.id).filter((id) => id !== 'end')
    const built = scene(all(ids.map((id) => [id, 'おまかせ'])))
    for (const id of ids) {
      expect(types(built.draws, id)).toEqual(['label'])
      expect(built.regions.some((r) => r.item === id)).toBe(true)
    }
  })
  it('画面読み上げ向けの文章', () => {
    expect(describeScene(parse(example))).toContain('ねこ 3びき（かり）。')
    expect(describeScene(parse(example))).toContain('見た目は まだ きめていない')
  })
})
