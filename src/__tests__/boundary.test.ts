// 境界値と、「他の行を変えない」「未定を黙って埋めない」の抜けを守る

import { describe, expect, it } from 'vitest'
import { findItem, parse, readValue } from '../lang/parse'
import { addNegation, removeNegation, setValue, writeScale, writeText } from '../lang/write'
import { REQUIRED, canPlay, newSource, shelfItem, type ItemId } from '../kit/kakurenbo'
import { NEXT_SECONDS, act, remaining, rulesOf, startGame, tick, type Game, type Rules } from '../play/game'
import { buildScene, labelled } from '../view/scene'

const lines = (s: string) => s.split('\n')
const changed = (before: string, after: string) =>
  lines(after).flatMap((l, i) => (l === lines(before)[i] ? [] : [i]))
const set = (source: string, id: ItemId, value: string) =>
  setValue(source, shelfItem(id).scene, shelfItem(id).name, value)

describe('連続値の位置の境界', () => {
  const scale = (at: string) => readValue(`かたい→やわらかい ${at}`)
  it.each(['0', '0.5', '1', '0.99', '0.01', '0.25', '1.0'])('%s は連続値', (at) => {
    expect(scale(at).value.kind).toBe('scale')
  })
  it.each(['1.01', '2', '-0.01'])('%s は連続値にならず、文字として読む', (at) => {
    expect(scale(at).value.kind).toBe('text')
  })
  it('小数3桁は連続値にしない', () => {
    expect(scale('0.123').value.kind).toBe('text')
  })
  it('書くときは範囲の外を切り詰め、2桁に丸める', () => {
    const out = (at: number) => writeScale([{ left: 'a', right: 'b', at }])
    expect(out(-0.01)).toBe('a→b 0')
    expect(out(1.01)).toBe('a→b 1')
    expect(out(0.999)).toBe('a→b 1')
    expect(out(0.005)).toBe('a→b 0.01')
    expect(out(0.994)).toBe('a→b 0.99')
  })
})

describe('値の読み方の抜け', () => {
  it('?3 と ?abc は ? の記号ではなく文字', () => {
    expect(readValue('?3').value).toEqual({ kind: 'text', text: '?3', broken: false })
    expect(readValue('？あ').value).toMatchObject({ kind: 'text' })
  })
  it('前後の空白は値に含めない', () => {
    expect(readValue('  ねこ  ').value).toMatchObject({ text: 'ねこ' })
    expect(readValue('   ').value).toEqual({ kind: 'undefined', memo: '' })
  })
  it('~~3 のように重ねても、仮置き1つ分として読む', () => {
    const r = readValue('~~3')
    expect(r.provisional).toBe(true)
  })
  it('なし と おまかせ の前後に文字が付けば、ただの文字', () => {
    for (const t of ['なしです', 'おまかせする', 'ほぼなし']) {
      expect(readValue(t).value).toMatchObject({ kind: 'text', text: t })
    }
  })
  it('writeText は改行・「始まり・」終わり・空白だけでも読み戻せる', () => {
    for (const t of ['a\nb', '「a', 'a」', '  x  ', '「', '」']) {
      const back = readValue(writeText(t)).value
      expect(back).toMatchObject({ kind: 'text' })
    }
    expect(readValue(writeText('a\nb')).value).toMatchObject({ text: 'a b' })
    expect(readValue(writeText('   ')).value.kind).toBe('undefined')
  })
})

describe('他の行を1文字も変えない', () => {
  const noTrailing = '# t\n## a\n- x: ?\n- y: 1'
  it('末尾改行の無いファイルで項目を変えても、末尾に改行は増えない', () => {
    const next = set(noTrailing, 'who', 'ねこ')
    expect(next.endsWith('\n')).toBe(true) // 新しい場面を足す
    expect(next.startsWith(noTrailing)).toBe(true)
    expect(setValue(noTrailing, 'a', 'y', '2')).toBe('# t\n## a\n- x: ?\n- y: 2')
  })
  it('末尾改行の無いファイルに 違う を足しても、既存の行は同じ', () => {
    const next = addNegation(noTrailing, 'a', 'y', '2')
    expect(next).toBe('# t\n## a\n- x: ?\n- y: 1\n  - 違う: 2')
  })
  it('知らない添え・メモ・空行の位置が、違う を足しても保たれる', () => {
    const source = '## a\n- x: ?\n  - 知らない: q\n\nメモ\n- y: 1\n'
    const next = addNegation(source, 'a', 'x', 'くろ')
    const rest = lines(next).filter((l) => l !== '  - 違う: くろ')
    expect(rest).toEqual(lines(source))
  })
  it('同じ場面に同じ名前が重なるとき、最初の行だけが変わる', () => {
    const source = '## a\n- x: 1\n- x: 2\n'
    expect(changed(source, setValue(source, 'a', 'x', '9'))).toEqual([1])
  })
  it('どうなる の2項目は、片方を変えても他方が変わらない', () => {
    const source = '## 見つけたとき\n- どうなる: ?\n## ぜんぶ見つけたら\n- どうなる: ?\n'
    expect(changed(source, setValue(source, '見つけたとき', 'どうなる', 'あ'))).toEqual([1])
    expect(changed(source, setValue(source, 'ぜんぶ見つけたら', 'どうなる', 'い'))).toEqual([3])
  })
  it('全角 ： と余分な空白の行は、値より前が保たれる', () => {
    const source = '## a\n- 誰が：   ?\n'
    expect(setValue(source, 'a', '誰が', 'ねこ')).toBe('## a\n- 誰が：   ねこ\n')
  })
  it('- 誰が:ねこ（: の後ろに空白なし）は項目でなく印が付き、決めても元の行は残る', () => {
    const source = '## a\n- 誰が:ねこ\n'
    expect(parse(source).items).toEqual([])
    expect(parse(source).lines[1].problem).toBeTruthy()
    const next = setValue(source, 'a', '誰が', '犬')
    expect(lines(next)).toContain('- 誰が:ねこ')
    expect(findItem(parse(next), 'a', '誰が')?.value).toMatchObject({ text: '犬' })
  })
  it('空のファイルに2項目を決めても、場面が二重にならず読める', () => {
    let s = set('', 'who', 'ねこ')
    s = set(s, 'where', '草むら')
    const doc = parse(s)
    expect(doc.lines.filter((l) => l.kind === 'scene').map((l) => l.raw)).toEqual(['## はじまり'])
    expect(findItem(doc, 'はじまり', '誰が')).toBeDefined()
    expect(findItem(doc, 'はじまり', 'どこに')).toBeDefined()
  })
  it('変えていない項目の値と ~ の印は、別の項目を決めても残る', () => {
    const s = set(set(newSource(), 'count', '~3'), 'who', 'ねこ')
    expect(findItem(parse(s), 'はじまり', '何びき')).toMatchObject({ provisional: true })
    expect(changed(set(newSource(), 'count', '~3'), s)).toHaveLength(1)
  })
  it('? 後で のメモは、他を決めても残り、遊びに使われない', () => {
    const s = set(set(newSource(), 'who', '? 後で'), 'where', 'はこ')
    expect(lines(s).filter((l) => l.includes('? 後で'))).toHaveLength(1)
    expect(canPlay(parse(s))).toBe(false)
  })
})

describe('違う の重複と削除', () => {
  const base = '## a\n- x: ?\n'
  it('2回足しても1行。「くろ」と くろ も同じ', () => {
    const once = addNegation(base, 'a', 'x', 'くろ')
    expect(addNegation(once, 'a', 'x', 'くろ')).toBe(once)
    expect(addNegation(once, 'a', 'x', '「くろ」')).toBe(once)
  })
  it('消すと、同じ値の行が全部消え、別の値は残る', () => {
    const s = '## a\n- x: ?\n  - 違う: くろ\n  - 違う: しろ\n  - 違う: 「くろ」\n'
    const out = removeNegation(s, 'a', 'x', 'くろ')
    expect(lines(out)).toEqual(['## a', '- x: ?', '  - 違う: しろ', ''])
  })
  it('無い 違う を消しても何も変わらない', () => {
    expect(removeNegation(base, 'a', 'x', 'くろ')).toBe(base)
    expect(removeNegation(base, 'a', 'zzz', 'くろ')).toBe(base)
  })
})

describe('遊べる条件の境界', () => {
  const ready = (count: string) =>
    ([['who', 'ねこ'], ['where', 'はこ'], ['count', count], ['how', 'さわる'], ['then', '鳴いて出てくる']] as const).reduce(
      (s, [id, v]) => set(s, id, v),
      newSource(),
    )
  it('5項目のどれか1つが ? なら、足りないのはその1つだけ', () => {
    for (const id of REQUIRED) {
      const s = set(ready('3'), id, '?')
      expect(canPlay(parse(s))).toBe(false)
    }
  })
  it('何びきは 1〜6 が数。0・7・全角・語は rulesOf で 0', () => {
    for (const [c, n] of [['1', 1], ['6', 6], ['0', 0], ['7', 0], ['３', 0], ['たくさん', 0], ['-1', 0]] as const) {
      expect(rulesOf(parse(ready(c))).count).toBe(n)
    }
  })
  it('自分の言葉の 誰が・どこに でも遊べる', () => {
    const s = set(set(ready('2'), 'who', 'りゅう'), 'where', 'そら')
    expect(canPlay(parse(s))).toBe(true)
  })
  it('どうすると が棚の外でも遊べるが、rulesOf では null', () => {
    const doc = parse(set(ready('2'), 'how', 'じっと見る'))
    expect(canPlay(doc)).toBe(true)
    expect(rulesOf(doc).how).toBeNull()
  })
})

describe('遊びの境界', () => {
  const rules: Rules = { count: 3, how: 'tap', then: 'cry', limit: 30, end: 'again' }
  const clear = (g: Game, r: Rules, at: number) =>
    g.friends.reduce((acc, f) => act(acc, r, f.spot, 'tap', at), g)
  it('時間せいげん 29.99 / 30 / 30.01', () => {
    expect(tick(startGame(rules, 1, 0), rules, 29.99).result).toBe('playing')
    expect(tick(startGame(rules, 1, 0), rules, 30).result).toBe('timeup')
    expect(tick(startGame(rules, 1, 0), rules, 30.01).result).toBe('timeup')
  })
  it('60秒の枠も同じ境界', () => {
    const r = { ...rules, limit: 60 }
    expect(tick(startGame(r, 1, 0), r, 59.99).result).toBe('playing')
    expect(tick(startGame(r, 1, 0), r, 60).result).toBe('timeup')
  })
  it('開始時刻が0でなくても、経過で測る', () => {
    expect(tick(startGame(rules, 1, 100), rules, 129.99).result).toBe('playing')
    expect(tick(startGame(rules, 1, 100), rules, 130).result).toBe('timeup')
  })
  it('全部見つけた後は、時間が過ぎても時間切れにならない', () => {
    const cleared = clear(startGame(rules, 1, 0), rules, 5)
    expect(cleared.result).toBe('cleared')
    expect(tick(cleared, { ...rules, end: 'stop' }, 100).result).toBe('cleared')
  })
  it('時間切れ・全部見つけた後の操作は無効', () => {
    const timeup = tick(startGame(rules, 1, 0), rules, 31)
    expect(act(timeup, rules, timeup.friends[0].spot, 'tap', 32)).toBe(timeup)
    const cleared = clear(startGame(rules, 1, 0), rules, 5)
    expect(act(cleared, rules, 0, 'tap', 6)).toBe(cleared)
  })
  it('次の回は 2.49 秒では始まらず、2.5 秒で始まる', () => {
    const cleared = clear(startGame(rules, 1, 0), rules, 5)
    expect(tick(cleared, rules, 5 + NEXT_SECONDS - 0.01)).toBe(cleared)
    const next = tick(cleared, rules, 5 + NEXT_SECONDS)
    expect(next.play).toBe(2)
    expect(next.result).toBe('playing')
    expect(next.startedAt).toBe(5 + NEXT_SECONDS)
  })
  it('end が おしまい なら、何秒待っても次は始まらない', () => {
    const r = { ...rules, end: 'stop' as const }
    const cleared = clear(startGame(r, 1, 0), r, 5)
    expect(tick(cleared, r, 1000)).toBe(cleared)
  })
  it('ふえる は6匹で止まる。次の回の最初は 増えた分から', () => {
    const r: Rules = { ...rules, limit: null, count: 5, end: 'more' }
    let g = startGame(r, 1, 0)
    const sizes: number[] = []
    for (let i = 0; i < 4; i++) {
      sizes.push(g.friends.length)
      g = clear(g, r, 10 * (i + 1))
      g = tick(g, r, 10 * (i + 1) + NEXT_SECONDS)
    }
    expect(sizes).toEqual([5, 6, 6, 6])
  })
  it('何びき 6 のとき にげる は、全隠れ場所が埋まっていても落ちず、2回目で見つかる', () => {
    const r: Rules = { count: 6, how: 'tap', then: 'flee', limit: null, end: 'stop' }
    let g = startGame(r, 1, 0)
    expect(g.friends).toHaveLength(6)
    for (const f of g.friends) g = act(g, r, f.spot, 'tap', 1)
    expect(remaining(g)).toBeGreaterThan(0)
    for (const f of g.friends) g = act(g, r, f.spot, 'tap', 2)
    expect(g.result).toBe('cleared')
  })
  it('何びき 0 は誰もいない。全員見つかった扱いにならない', () => {
    const r: Rules = { ...rules, count: 0 }
    const g = startGame(r, 1, 0)
    expect(g.friends).toEqual([])
    expect(g.result).toBe('playing')
  })
  it('何も隠れていない場所をさわっても何も変わらない', () => {
    const g = startGame(rules, 1, 0)
    const empty = [0, 1, 2, 3, 4, 5].find((s) => !g.friends.some((f) => f.spot === s))!
    expect(act(g, rules, empty, 'tap', 1)).toBe(g)
  })
  it('同じ子を2回さわっても、見つけた時刻は最初のまま', () => {
    const g = startGame(rules, 1, 0)
    const spot = g.friends[0].spot
    const once = act(g, rules, spot, 'tap', 1)
    expect(act(once, rules, spot, 'tap', 2)).toBe(once)
  })
})

describe('景色の札', () => {
  const sceneOf = (s: string) => buildScene(parse(s), { time: 1, seed: 1 })
  const texts = (s: string) => sceneOf(s).draws.flatMap((d) => (d.type === 'label' ? [d.text] : []))
  it('札は3つまで。4つ目以降の未定には札が出ない', () => {
    expect(labelled(parse(newSource())).length).toBeLessThanOrEqual(3)
    expect(texts(newSource()).filter((t) => t.endsWith('？'))).toHaveLength(3)
  })
  it('動き の ? 分からない に わからない の札が出る', () => {
    const s = set(set(set(set(newSource(), 'who', 'ねこ'), 'where', 'はこ'), 'count', '1'), 'motion', '? 分からない')
    expect(texts(s)).toContain('わからない')
  })
  it('見た目・時間・なまえ・動き の おまかせ に文字札が出る', () => {
    for (const id of ['look', 'time', 'name', 'motion'] as const) {
      const s = set(set(set(set(newSource(), 'who', 'ねこ'), 'where', 'はこ'), 'count', '1'), id, 'おまかせ')
      expect(texts(s).some((t) => t.includes('おまかせ')), id).toBe(true)
    }
  })
})
