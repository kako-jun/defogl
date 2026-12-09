import { describe, expect, it } from 'vitest'
import { parse } from '../lang/parse'
import { setValue } from '../lang/write'
import {
  CORNERS, REQUIRED, SHELF, canPlay, choicesFor, missingForPlay, newSource, nothingDecided, reading, shelfItem,
  unknownItems,
} from '../kit/kakurenbo'
import { guideOf } from '../kit/guide'
import example from '../../examples/kakureru-neko.defogl.md?raw'

describe('棚', () => {
  it('しつもんの全選択肢と どうなる に「えらぶと」「かわりに」がある', () => {
    const asked = SHELF.filter((s) => s.method === 'question' || s.id === 'then')
    expect(asked.map((s) => s.id)).toEqual(['count', 'time', 'then', 'end'])
    for (const choice of asked.flatMap((s) => s.choices)) {
      expect(choice.gain).toBeTruthy()
      expect(choice.cost).toBeTruthy()
    }
    expect(CORNERS).toHaveLength(4)
  })
  it('新しいファイルは11項目が全部 ?', () => {
    const doc = parse(newSource())
    expect(doc.items).toHaveLength(11)
    expect(nothingDecided(doc)).toBe(true)
    expect(unknownItems(doc)).toEqual([])
    expect(missingForPlay(doc)).toEqual(REQUIRED)
  })
  it('遊べる条件は5項目が値か仮置き', () => {
    let source = newSource()
    for (const [id, value] of [['who', 'ねこ'], ['where', '草むら'], ['count', '~3'], ['how', 'さわる']] as const) {
      source = setValue(source, shelfItem(id).scene, shelfItem(id).name, value)
    }
    expect(missingForPlay(parse(source))).toEqual(['then'])
    expect(canPlay(parse(setValue(source, '見つけたとき', 'どうなる', '~鳴いて出てくる')))).toBe(true)
    for (const not of ['なし', 'おまかせ', '? 分からない']) {
      expect(canPlay(parse(setValue(source, '見つけたとき', 'どうなる', not)))).toBe(false)
    }
  })
  it('見本の読み', () => {
    const doc = parse(example)
    expect(reading(doc, 'name')).toMatchObject({ state: 'value', text: 'なし', choice: undefined })
    expect(reading(doc, 'count')).toMatchObject({ provisional: true, count: 3 })
    expect(reading(doc, 'time')).toEqual({ state: 'null', provisional: false })
    expect(reading(doc, 'motion')).toMatchObject({ at: [0.3, 0.7] })
    expect(reading(doc, 'end')).toEqual({ state: 'undefined', memo: '分からない' })
    expect(choicesFor(doc, 'look').map((c) => c.value)).toContain('みけ')
    expect(choicesFor(parse(newSource()), 'look').map((c) => c.value)).not.toContain('みけ')
  })
})

describe('案内', () => {
  it('おまかせ・なし は あそべる条件を満たさず、案内で理由を言う', () => {
    const base = ['who', 'where', 'count', 'how', 'then'].reduce(
      (s, id) => setValue(s, shelfItem(id as never).scene, shelfItem(id as never).name, id === 'who' ? 'ねこ' : '1'),
      newSource(),
    )
    const delegated = setValue(base, shelfItem('how').scene, 'どうすると', 'おまかせ')
    expect(canPlay(parse(delegated))).toBe(false)
    expect(guideOf(parse(delegated), false)).toBe('どうすると が おまかせ。この試作では えらんで あげられないので きめてね')
    expect(guideOf(parse(setValue(base, shelfItem('how').scene, 'どうすると', 'なし')), false)).toContain('が なし')
  })
})
