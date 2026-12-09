// 通しの流れ: 置く → 決める → ねこが動いて遊べる

import assert from 'node:assert/strict'
import { VIEWPORTS, findAll, openFileView, runChecks } from './lib.mjs'

const file = (page) => page.getByRole('textbox', { name: 'ファイルの なかみ' })
const guide = (page) => page.getByTestId('guide').textContent()
const choose = async (page, hole, value) => {
  await page.locator(`[data-hole=${hole}]`).click()
  await page.locator(`[data-testid=words-${hole}] [data-value="${value}"]`).click()
}
const has = async (page, line) => assert.ok((await file(page).inputValue()).split('\n').includes(line), line)

await runChecks([
  [
    'あたらしく → おはなし → 何びき → あそぶ → 全部見つける',
    async ({ open }) => {
      const page = await open()
      await page.getByRole('button', { name: 'あたらしく' }).click()
      await page.getByRole('button', { name: 'あたらしく する' }).click()
      assert.match(await guide(page), /おはなしの あなを うめてみよう/)

      await choose(page, 'who', 'ねこ')
      await has(page, '- 誰が: ねこ')
      await choose(page, 'where', '草むら')
      await has(page, '- どこに: 草むら')
      await choose(page, 'how', 'さわる')
      await has(page, '- どうすると: さわる')
      await choose(page, 'then', '鳴いて出てくる')
      assert.match(await guide(page), /あと 1つ きめると あそべるよ: 何びき/)

      // 足りないうちに押すと、足りない項目が出る
      await page.getByRole('button', { name: 'あそぶ' }).click()
      await page.locator('[data-open=count]').click()
      await page.locator('.option[data-value="3"]').click()
      await has(page, '- 何びき: 3')
      assert.match(await guide(page), /あそべるよ/)

      await page.getByRole('button', { name: 'あそぶ' }).click()
      assert.match(await guide(page), /ねこを さがそう（さわる）/)
      await findAll(page)
      assert.equal(await page.getByTestId('play-state').textContent(), 'のこり 0')
      // ぜんぶ見つけたら は未定なので、終わりの画面のもやを押すと質問が出る
      await page.locator('.hit[data-item=end]').click()
      await page.getByTestId('item-end').waitFor()

      // 再読み込みしても残っている。もどす で1手戻る
      await page.reload()
      await has(page, '- 何びき: 3')
    },
  ],
  [
    'みほん → 仮置きを みとめる → どうなる を決めて遊べる',
    async ({ open }) => {
      const page = await open()
      await page.getByRole('button', { name: 'みほん' }).click()
      await has(page, '- 何びき: ~3')
      await page.locator('.hit[data-item=count]').click()
      await page.getByRole('button', { name: 'みとめる' }).click()
      await has(page, '- 何びき: 3')
      await page.getByRole('button', { name: 'もどす' }).click()
      await has(page, '- 何びき: ~3')
      await page.locator('.hit[data-item=count]').click()
      await page.getByRole('button', { name: 'みとめる' }).click()
      await choose(page, 'then', 'その場で ひかる')
      await page.getByRole('button', { name: 'あそぶ' }).click()
      await findAll(page)
      assert.equal(await page.getByTestId('play-state').textContent(), 'のこり 0')
    },
  ],
  [
    'ファイル欄を手で書き換えるとプレビューに反映する。行を押すと項目が開く',
    async ({ open }) => {
      const page = await open()
      await choose(page, 'who', 'ねこ')
      const source = await file(page).inputValue()
      await file(page).fill(source.replace('- 何びき: ?', '- 何びき: 5'))
      await page.waitForFunction(() =>
        document.querySelector('[data-testid=scene-text]').textContent.includes('ねこ 5びき'),
      )
      const index = (await file(page).inputValue()).split('\n').indexOf('- 時間せいげん: ?')
      await file(page).evaluate((el, line) => {
        const at = el.value.split('\n').slice(0, line).join('\n').length + 1
        el.setSelectionRange(at, at)
        el.click()
      }, index)
      await page.getByTestId('item-time').waitFor()
    },
  ],
  [
    '長押し・なでる',
    async ({ open }) => {
      for (const how of ['ながく おす', 'なでる']) {
        const page = await open()
        await page.clock.install()
        await choose(page, 'who', 'うさぎ')
        await choose(page, 'where', 'はこ')
        await choose(page, 'how', how)
        await choose(page, 'then', '鳴いて出てくる')
        await page.locator('.hit[data-item=count]').click()
        await page.locator('.option[data-value="1"]').click()
        await page.getByRole('button', { name: 'あそぶ' }).click()
        for (let spot = 0; spot < 6; spot++) {
          const target = page.locator(`[data-spot="${spot}"]`)
          if ((await target.count()) === 0) break
          const box = await target.boundingBox()
          await page.mouse.move(box.x + 10, box.y + box.height / 2)
          await page.mouse.down()
          if (how === 'なでる') await page.mouse.move(box.x + box.width - 10, box.y + box.height / 2, { steps: 8 })
          // 長押しは、ページの時計を進めて長押しの時間を越える(実際には待たない)
          else await page.clock.runFor(700)
          await page.mouse.up()
        }
        assert.equal(await page.getByTestId('play-state').textContent(), 'のこり 0', how)
      }
    },
  ],
  [
    '狭い画面: ファイルは全面に開き、行を押すと閉じて項目が開く',
    async ({ open }) => {
      const page = await open({ viewport: VIEWPORTS[0] })
      await openFileView(page)
      await page.getByRole('button', { name: 'みほん' }).click()
      await openFileView(page)
      await page.getByRole('button', { name: '- 何びき: ~3' }).click()
      await page.getByTestId('item-count').waitFor()
      assert.equal(await page.locator('.file').count(), 0)
    },
  ],
])
