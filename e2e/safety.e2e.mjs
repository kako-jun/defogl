// 内容を勝手に変えない・失わない・知らせる

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { VIEWPORTS, runChecks } from './lib.mjs'

const file = (page) => page.getByRole('textbox', { name: 'ファイルの なかみ' })
const dialog = (page) => page.getByRole('alertdialog')
const stored = (page) => page.evaluate(() => localStorage.getItem('defogl.source'))
const pick = (page, bytes) =>
  page.locator('input[type=file]').setInputFiles({ name: 'a.md', mimeType: 'text/markdown', buffer: Buffer.from(bytes) })
const drop = (page, text) =>
  page.evaluate((body) => {
    const data = new DataTransfer()
    data.items.add(new File([body], 'a.md'))
    document.querySelector('.file').dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true }))
  }, text)

await runChecks([
  [
    'CRLF と BOM は、ひらく・手書き・ほぞん で残る。UTF-8 でないファイルは読まない',
    async ({ open }) => {
      const page = await open()
      const source = '\uFEFF# t\r\n\r\n## はじまり\r\n- 誰が: ?\r\n- メモ: x\r\n'
      await pick(page, source)
      await page.waitForFunction((s) => localStorage.getItem('defogl.source') === s, source)
      const text = await file(page).inputValue()
      await file(page).fill(text.replace('- メモ: x', '- メモ: y'))
      await file(page).blur()
      const edited = source.replace('メモ: x', 'メモ: y')
      assert.equal(await stored(page), edited)
      const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'ほぞん' }).first().click()])
      assert.equal(await readFile(await download.path(), 'utf8'), edited)

      await pick(page, [0x82, 0xa0, 0x0a])
      assert.match(await dialog(page).textContent(), /ひらけません/)
      await dialog(page).getByRole('button', { name: 'とじる' }).click()
      assert.equal(await stored(page), edited)
    },
  ],
  [
    '触った内容があるときだけ確認する。入力中に置いても もどせる',
    async ({ open }) => {
      const page = await open()
      await page.getByRole('button', { name: 'みほん' }).click()
      assert.equal(await dialog(page).count(), 0)
      await file(page).click()
      await file(page).fill('# じぶんの\n')
      // 読み直しを待たずに、ファイルを置く
      await drop(page, '# べつの\n')
      await dialog(page).waitFor()
      // 開いたらフォーカスが中に移り、Escape で閉じる
      assert.equal(await page.evaluate(() => !!document.activeElement.closest('.dialog')), true)
      await page.keyboard.press('Escape')
      assert.equal(await dialog(page).count(), 0)
      assert.equal(await stored(page), '# じぶんの\n')
      await drop(page, '# べつの\n')
      await dialog(page).getByRole('button', { name: 'やめる' }).click()
      await file(page).click()
      await file(page).fill('# じぶんの 2\n')
      await drop(page, '# べつの\n')
      await dialog(page).getByRole('button', { name: 'ひらく' }).click()
      assert.equal(await stored(page), '# べつの\n')
      await page.getByRole('button', { name: 'もどす' }).click()
      assert.equal(await stored(page), '# じぶんの 2\n')
    },
  ],
  [
    'どうなる が棚に無い言葉なら知らせて、見つかった扱いにしない',
    async ({ open }) => {
      const page = await open()
      await file(page).fill(
        '# t\n## はじまり\n- 誰が: ねこ\n- どこに: はこ\n- 何びき: 6\n## 見つけたとき\n- どうすると: さわる\n- どうなる: おどる\n',
      )
      await file(page).blur()
      await page.getByRole('button', { name: 'あそぶ' }).click()
      assert.match(await page.getByTestId('how-to-play').textContent(), /どうなる「おどる」は この試作では うごかせないよ/)
      await page.locator('[data-spot="0"]').click()
      assert.equal(await page.getByTestId('play-state').textContent(), 'のこり 6')
    },
  ],
  [
    '仮置きは触っただけでは決まらない。ちがう にした言葉は入れても決まらない',
    async ({ open }) => {
      const page = await open()
      const source = '# t\n## はじまり\n- 誰が: ?\n  - 違う: りゅう\n## さがしているあいだ\n- 動き: ?\n## 見つけたとき\n- さわりごこち: ~かたい→やわらかい 0.5\n'
      await file(page).fill(source)
      await file(page).blur()
      await page.locator('[data-chip=feel]').click()
      const range = page.getByRole('slider', { name: 'やわらかさ' })
      await range.click()
      await range.press('ArrowRight')
      await range.press('ArrowLeft')
      await page.waitForTimeout(100)
      assert.equal(await stored(page), source.replace('~かたい→やわらかい 0.5', 'かたい→やわらかい 0.5'))
      await page.getByRole('button', { name: 'もどす' }).click()
      await page.getByRole('button', { name: 'もどす' }).click()
      assert.equal(await stored(page), source)
      await range.click()
      assert.equal(await stored(page), source)
      // 未定のとき、まん中を直接押しても決まる
      await page.locator('[data-chip=motion]').click()
      await page.getByTestId('item-motion').waitFor()
      await file(page).fill(source.replace('~かたい→やわらかい 0.5', '?'))
      await file(page).blur()
      await page.locator('[data-chip=feel]').click()
      const box = await range.boundingBox()
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
      assert.match(await stored(page), /- さわりごこち: かたい→やわらかい 0\.\d+/)
      await file(page).fill(source)
      await file(page).blur()

      await page.locator('[data-hole=who]').click()
      await page.getByRole('button', { name: 'じぶんのことば' }).click()
      await page.getByRole('textbox', { name: 'じぶんのことば' }).fill('りゅう')
      await page.getByRole('button', { name: 'いれる' }).click()
      assert.match(await page.getByTestId('words-who').getByRole('alert').textContent(), /やっぱり/)
      assert.equal(await stored(page), source)
      await page.getByTestId('words-who').getByRole('button', { name: 'やっぱり' }).click()
      await page.getByRole('button', { name: 'いれる' }).click()
      assert.match(await stored(page), /- 誰が: りゅう/)
    },
  ],
  [
    '長い言葉でも、390px 幅で横にはみ出さない',
    async ({ open }) => {
      const page = await open({ viewport: VIEWPORTS[0] })
      const long = 'とてもながいなまえのいきもの'.repeat(8)
      const source = `# ${long}\n## はじまり\n- 誰が: ${long}\n  - 違う: ${long}い\n- なまえ: ~${long}\n- どこに: ${long}\n- 何びき: 3\n## 見つけたとき\n- どうすると: ${long}\n- どうなる: ${long}\n- ${long}: 1\n`
      await page.evaluate((s) => localStorage.setItem('defogl.source', s), source)
      await page.reload()
      const check = async (label) => {
        const wide = await page.evaluate(() =>
          [...document.querySelectorAll('body *:not(.sr-only)')]
            .filter((el) => {
              const box = el.getBoundingClientRect()
              if (box.width === 0 || el.closest('.chip-text, .header h1')) return false
              const scrolls = ['auto', 'scroll'].includes(getComputedStyle(el).overflowX)
              return box.right > innerWidth + 0.5 || box.left < -0.5 || (scrolls && el.scrollWidth > el.clientWidth + 1)
            })
            .map((el) => `${el.tagName}.${el.className}`),
        )
        assert.deepEqual(wide, [], label)
      }
      for (const selector of ['[data-hole=who]', '[data-chip=name]', '[data-hole=how]']) {
        await page.locator(selector).click()
        await check(selector)
      }
      await page.getByRole('button', { name: 'あそぶ' }).click()
      await check('遊んでいる')
      assert.ok((await page.getByTestId('guide').textContent()).length < 80)
    },
  ],
  [
    '残せないときは、どの幅でも知らせる',
    async ({ open }) => {
      for (const viewport of VIEWPORTS) {
        const page = await open({ viewport })
        await page.addInitScript(() => {
          Storage.prototype.setItem = () => {
            throw new Error('full')
          }
        })
        await page.reload()
        assert.ok(await page.locator('.guide .warn').isVisible(), `${viewport.width}`)
        assert.match(await page.locator('.guide .warn').textContent(), /のこせません/)
      }
    },
  ],
])
