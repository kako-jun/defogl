import { describe, expect, it } from 'vitest'
import { findItem, parse, readValue, sameValue } from '../lang/parse'
import { acceptProvisional, addNegation, editorText, removeNegation, restoreEol, serialize, setValue, writeScale, writeText } from '../lang/write'
import { decodeUtf8, fileName } from '../ui/files'
import example from '../../examples/kakureru-neko.defogl.md?raw'
import language from '../../docs/language.md?raw'

const undef = (memo = '') => ({ value: { kind: 'undefined', memo }, provisional: false })
const text = (t: string, broken = false, provisional = false) => ({ value: { kind: 'text', text: t, broken }, provisional })

describe('値の読み方', () => {
  it('4つの状態', () => {
    expect(readValue('?')).toEqual(undef())
    expect(readValue('なし')).toEqual({ value: { kind: 'null' }, provisional: false })
    expect(readValue('3')).toEqual(text('3'))
    expect(readValue('~3')).toEqual(text('3', false, true))
  })
  it('メモ・おまかせ・「」', () => {
    expect(readValue('? 分からない')).toEqual(undef('分からない'))
    expect(readValue('おまかせ').value).toEqual({ kind: 'delegate' })
    expect(readValue('「なし」')).toEqual(text('なし'))
    expect(readValue('「?」')).toEqual(text('?'))
  })
  it('~なし は仮の null、文字の「なし」は ~「なし」', () => {
    expect(readValue('~なし')).toEqual({ value: { kind: 'null' }, provisional: true })
    expect(readValue('～なし')).toEqual({ value: { kind: 'null' }, provisional: true })
    expect(readValue('~「なし」')).toEqual(text('なし', false, true))
    expect(acceptProvisional('- a: ~なし', null, 'a')).toBe('- a: なし')
  })
  it('連続値と2軸', () => {
    expect(readValue('かたい→やわらかい 0.8').value).toEqual({
      kind: 'scale',
      axes: [{ left: 'かたい', right: 'やわらかい', at: 0.8 }],
    })
    const two = readValue('ゆっくり→すばやい 0.3 × じっと->うろうろ 0.7').value
    expect(two.kind === 'scale' && two.axes.map((a) => a.at)).toEqual([0.3, 0.7])
  })
  it('全角の受け付け', () => {
    expect(readValue('？ 後で')).toEqual(undef('後で'))
    expect(readValue('～3')).toEqual(text('3', false, true))
    expect(findItem(parse('- なまえ：たま'), null, 'なまえ')?.value).toEqual(text('たま').value)
  })
  it('崩れた連続値は文字として読み、知らせる', () => {
    for (const bad of ['かたい→やわらかい 1.5', '→やわらかい 0.5', 'かたい→やわらかい']) {
      expect(readValue(bad)).toEqual(text(bad, true))
      expect(parse(`- さわりごこち: ${bad}`).lines[0].problem).toBeTruthy()
    }
  })
})

const messy = `# な\n\n> DEFOGL 0.1\n\nメモ\n- 全体の項目: x\n\n## はじまり\n- 知らない項目：  あ  \n  - 知らない添え: い\n  - 違う: くろ\n-こわれた行\n\n## さがしているあいだ\n- 動き: ?\n`

describe('往復', () => {
  it('何も変えずに書くと1文字も変わらない', () => {
    for (const source of [example, messy, '', messy.replace(/\n/g, '\r\n'), '﻿# a\n- b: c']) {
      expect(serialize(parse(source))).toBe(source)
    }
    expect(parse(example).version).toBe('0.1')
    expect(parse(example).title).toBe('かくれるねこ')
  })
  it('1項目を変えたら、その行以外は変わらない', () => {
    for (const source of [example, messy, messy.replace(/\n/g, '\r\n')]) {
      const before = source.split('\n')
      for (const item of parse(source).items) {
        const after = setValue(source, item.scene, item.name, 'かわった').split('\n')
        expect(after.length).toBe(before.length)
        expect(after.flatMap((l, i) => (l === before[i] ? [] : [i]))).toEqual([item.line])
      }
    }
  })
  it('無い項目は場面の中に足し、他の行は残る', () => {
    const next = setValue(messy, 'はじまり', '誰が', 'ねこ')
    expect(next.split('\n').filter((l) => l !== '- 誰が: ねこ')).toEqual(messy.split('\n'))
    expect(findItem(parse(next), 'はじまり', '誰が')).toBeDefined()
    expect(findItem(parse(setValue('# a\n', '新しい場面', 'x', '?')), '新しい場面', 'x')).toBeDefined()
  })
  it('違う を足して消すと元に戻る', () => {
    const added = addNegation(example, 'はじまり', '見た目', 'しろ')
    expect(findItem(parse(added), 'はじまり', '見た目')?.negations).toHaveLength(2)
    expect(removeNegation(added, 'はじまり', '見た目', 'しろ')).toBe(example)
  })
  it('仮置きを認めると ~ だけが外れる', () => {
    expect(acceptProvisional(example, 'はじまり', '何びき')).toBe(example.replace('~3', '3'))
  })
  it('読み違えられる文字は「」で書く', () => {
    for (const t of ['なし', 'おまかせ', '?', '~3', 'a→b', '「x」']) {
      expect(readValue(writeText(t))).toEqual(text(t))
    }
    expect(writeText('たま')).toBe('たま')
    expect(writeScale([{ left: 'かたい', right: 'やわらかい', at: 0.8049 }])).toBe('かたい→やわらかい 0.8')
  })
})

describe('見本', () => {
  it('examples の見本は language.md 5章のコードブロックと同じ', () => {
    const chapter = language.slice(language.indexOf('## 5. 完全な例'))
    const block = /```markdown\n([\s\S]*?)```/.exec(chapter)![1]
    expect(example).toBe(block)
  })
})

describe('中身の無い値と、コードの囲み', () => {
  it('`~`、`~?`、`「」` は仮置きでも値でもなく未定', () => {
    for (const [text, memo] of [['~', ''], ['~?', ''], ['~？ 後で', '後で'], ['「」', ''], ['~「」', ''], ['～ ', '']]) {
      expect(readValue(text)).toEqual({ value: { kind: 'undefined', memo }, provisional: false })
    }
  })
  it('コードの囲みの中は項目にしない。行は残す', () => {
    const source = '## a\n- x: 1\n```md\n- x: 2\n## b\n```\n- y: 3\n'
    const doc = parse(source)
    expect(doc.items.map((i) => [i.scene, i.name])).toEqual([['a', 'x'], ['a', 'y']])
    expect(doc.lines.some((l) => l.problem)).toBe(false)
    expect(serialize(doc)).toBe(source)
  })
  it('閉じていない囲みがあっても、足した項目は読める', () => {
    const next = setValue('# t\n```\n- 誰が: x\n', 'はじまり', '誰が', 'ねこ')
    expect(findItem(parse(next), 'はじまり', '誰が')?.value).toMatchObject({ text: 'ねこ' })
    expect(next).toContain('```\n- 誰が: x\n')
  })
  it('崩れた形の仮置きも、違う で戻せる', () => {
    const next = addNegation('- x: ~a→b\n', null, 'x', writeText('a→b'))
    const item = parse(next).items[0]
    expect(sameValue(item.value, item.negations[0].value)).toBe(true)
  })
})

describe('改行と BOM を残す', () => {
  const source = '\uFEFF# t\r\n## a\r\n- x: ?\r\n- y: 1\r\n'
  it('入力欄で書き換えても、変えていない行は1文字も変わらない', () => {
    expect(restoreEol(source, editorText(source))).toBe(source)
    expect(restoreEol(source, editorText(source).replace('- x: ?', '- x: 2\n- z: 3'))).toBe(
      '\uFEFF# t\r\n## a\r\n- x: 2\r\n- z: 3\r\n- y: 1\r\n',
    )
    expect(restoreEol('a\r\nb\nc', 'a\nb\nC')).toBe('a\r\nb\nC')
  })
  it('場面や 違う を足すときも CR+LF', () => {
    for (const next of [
      setValue(source, 'b', 'w', '1'),
      setValue(source, null, 'w', '1'),
      addNegation(source, 'a', 'y', '2'),
      addNegation('## a\r\n- y: 1', 'a', 'y', '2'),
    ]) {
      expect(next).not.toMatch(/(^|[^\r])\n/)
      expect(next.indexOf('\uFEFF')).toBeLessThanOrEqual(0)
    }
    expect(removeNegation('## a\r\n- y: 1\r\n  - 違う: 2', 'a', 'y', '2')).toBe('## a\r\n- y: 1')
  })
})

describe('書き出しと ファイル名', () => {
  it('? や ~ で始まる文字は、いつも「」で囲んで書く', () => {
    for (const t of ['?3', '？', '~a', '～', '?']) {
      expect(writeText(t)).toBe(`「${t}」`)
      expect(readValue(writeText(t))).toEqual(text(t))
    }
  })
  it('同じ値の 違う が重なっていたら、まとめて消す', () => {
    expect(removeNegation('- x: ?\n  - 違う: a\n  - 違う: a\n  - 違う: b\n', null, 'x', 'a')).toBe('- x: ?\n  - 違う: b\n')
  })
  it('長い題名のファイル名は切る', () => {
    const name = fileName('あ'.repeat(200))
    expect([...name].length).toBeLessThan(60)
    expect(name.endsWith('.defogl.md')).toBe(true)
    expect(fileName('a/b')).toBe('a_b.defogl.md')
  })
})

describe('ファイルの文字コード', () => {
  it('UTF-8 は BOM を残して読み、それ以外は読まない', () => {
    expect(decodeUtf8(new Uint8Array([0xef, 0xbb, 0xbf, 0x61]))).toBe('\uFEFFa')
    // Shift_JIS の「あ」と、UTF-16
    expect(decodeUtf8(new Uint8Array([0x82, 0xa0]))).toBeNull()
    expect(decodeUtf8(new Uint8Array([0x61, 0x00]))).toBeNull()
  })
})
