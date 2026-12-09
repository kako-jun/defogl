import { describe, expect, it } from 'vitest'
import { SHELF, newSource, shelfItem, type ItemId } from '../kit/kakurenbo'
import { parse } from '../lang/parse'
import { addNegation, setValue } from '../lang/write'
import { buildScene, describeScene, type Draw } from '../view/scene'
import example from '../../examples/kakureru-neko.defogl.md?raw'

const options = { time: 1.25, seed: 1 }
const set = (source: string, id: ItemId, value: string) =>
  setValue(source, shelfItem(id).scene, shelfItem(id).name, value)
const scene = (source: string) => buildScene(parse(source), options)
const of = (draws: Draw[], item: ItemId) => draws.filter((d) => d.item === item)
const types = (draws: Draw[], item: ItemId) => of(draws, item).map((d) => d.type)

describe('描く物の一覧', () => {
  it('未定の項目には、もや・破線・札の3つが必ず付く', () => {
    const { draws } = scene(newSource())
    for (const { id } of SHELF) {
      expect(types(draws, id)).toEqual(expect.arrayContaining(['fog', 'dashed', 'label']))
    }
    expect(draws.some((d) => d.type === 'character')).toBe(false)
  })
  it('null の項目には何も出ない', () => {
    let source = newSource()
    for (const { id } of SHELF) source = set(source, id, 'なし')
    const built = scene(source)
    expect(built.draws).toEqual([])
    expect(built.regions).toEqual([])
  })
  it('仮置きには、縞と「かり」の札と破線', () => {
    const { draws } = scene(example)
    expect(types(draws, 'count')).toEqual(expect.arrayContaining(['stripes', 'dashed', 'label']))
    expect(of(draws, 'count').some((d) => d.type === 'label' && d.text === 'かり')).toBe(true)
    expect(draws.filter((d) => d.type === 'character' && d.clipBottom !== undefined)).toHaveLength(3)
  })
  it('おまかせ は文字の札だけ', () => {
    expect(types(scene(set(newSource(), 'look', 'おまかせ')).draws, 'look')).toEqual(['label'])
  })
  it('じぶんのことばは名札で、似た絵で代用しない', () => {
    const { draws } = scene(set(newSource(), 'who', 'りゅう'))
    expect(of(draws, 'who').map((d) => d.type)).toEqual(['tag'])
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
    const { draws } = scene(set(set(newSource(), 'who', 'ねこ'), 'count', '5'))
    expect(draws.filter((d) => d.type === 'character' && d.clipBottom !== undefined)).toHaveLength(5)
    expect(draws.some((d) => d.type === 'shadows')).toBe(false)
  })
  it('画面読み上げ向けの文章', () => {
    expect(describeScene(parse(example))).toContain('ねこ 3びき（かり）。')
    expect(describeScene(parse(example))).toContain('見た目は まだ きめていない')
  })
})
