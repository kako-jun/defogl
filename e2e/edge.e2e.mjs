// 境界と壊れた環境: 画面の切り替わり・同じファイルの再選択・もどせる手数・保存が読めない環境

import assert from 'node:assert/strict'
import { runChecks } from './lib.mjs'

const file = (page) => page.getByRole('textbox', { name: 'ファイルの なかみ' })
const stored = (page) => page.evaluate(() => localStorage.getItem('defogl.source'))
const pick = (page, text) =>
  page.locator('input[type=file]').setInputFiles({ name: 'a.md', mimeType: 'text/markdown', buffer: Buffer.from(text) })

await runChecks([
  [
    '画面の切り替え: 幅 899 は狭い・900 は広い。横向きは 639 が狭く 640 が広い',
    async ({ open }) => {
      const wideOf = async (viewport) => {
        const page = await open({ viewport })
        const wide = (await page.getByRole('button', { name: 'みほん' }).count()) > 0
        const narrow = (await page.getByRole('button', { name: 'ファイル', exact: true }).count()) > 0
        assert.notEqual(wide, narrow, `${viewport.width}x${viewport.height} は広い狭いのどちらか1つ`)
        return wide
      }
      assert.equal(await wideOf({ width: 899, height: 1000 }), false)
      assert.equal(await wideOf({ width: 900, height: 1000 }), true)
      assert.equal(await wideOf({ width: 639, height: 500 }), false)
      assert.equal(await wideOf({ width: 640, height: 500 }), true)
    },
  ],
  [
    '同じファイルを続けて2回ひらける',
    async ({ open }) => {
      const page = await open()
      for (const edited of ['# 手で直した\n', '# もう一度直した\n']) {
        await pick(page, '# 1つめ\n')
        if (edited !== '# 手で直した\n') await page.getByRole('alertdialog').getByRole('button', { name: 'ひらく' }).click()
        await page.waitForFunction(() => localStorage.getItem('defogl.source') === '# 1つめ\n')
        await file(page).fill(edited)
        await file(page).blur()
        assert.equal(await stored(page), edited)
      }
      // 3回目も、同じファイルをもう一度選べる
      await pick(page, '# 1つめ\n')
      await page.getByRole('alertdialog').getByRole('button', { name: 'ひらく' }).click()
      assert.equal(await stored(page), '# 1つめ\n')
    },
  ],
  [
    'もどせるのは10手まで。11手目は戻れない',
    async ({ open }) => {
      const page = await open()
      await page.getByRole('button', { name: 'あたらしく' }).click()
      await page.getByRole('button', { name: 'あたらしく する' }).click()
      const start = await stored(page)
      // 何びき を 1〜6 と選び直して、11手積む
      for (let i = 0; i < 11; i++) {
        await file(page).fill(`# t\n## はじまり\n- 何びき: ${i + 1}\n`)
        await file(page).blur()
      }
      const undo = page.getByRole('button', { name: 'もどす' })
      for (let i = 0; i < 10; i++) await undo.click()
      // 10手戻ると、最初の内容には戻れず、1手目の結果で止まる
      assert.equal(await stored(page), '# t\n## はじまり\n- 何びき: 1\n')
      assert.notEqual(await stored(page), start)
      assert.ok(await undo.isDisabled())
    },
  ],
  [
    '保存を読めない環境でも起動し、エラーを出さない',
    async ({ open }) => {
      const page = await open()
      await page.addInitScript(() => {
        Storage.prototype.getItem = () => {
          throw new Error('denied')
        }
      })
      await page.reload()
      assert.ok(await page.getByRole('button', { name: 'あそぶ' }).first().isVisible())
    },
  ],
  [
    '空にした内容は、再読み込みしても空のまま',
    async ({ open }) => {
      const page = await open()
      await file(page).fill('')
      await file(page).blur()
      await page.waitForFunction(() => localStorage.getItem('defogl.source') === '')
      await page.reload()
      assert.equal(await file(page).inputValue(), '')
    },
  ],
])
