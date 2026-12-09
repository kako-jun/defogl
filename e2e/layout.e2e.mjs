// 3つの画面の大きさで: 横にはみ出さない・案内が見えている・押せる所が44px以上

import assert from 'node:assert/strict'
import { VIEWPORTS, openFileView, runChecks, spots } from './lib.mjs'

async function inspect(page, label) {
  const result = await page.evaluate(() => {
    const shown = (el) => {
      const box = el.getBoundingClientRect()
      const style = getComputedStyle(el)
      return box.width > 0 && box.height > 0 && style.display !== 'none' && style.visibility !== 'hidden'
    }
    const targets = [...document.querySelectorAll('button, input:not([type=file]), .pad')].filter(shown)
    const small = targets
      .map((el) => ({ el, box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.width < 43.9 || box.height < 43.9)
      .map(({ el, box }) => `${el.textContent || el.getAttribute('aria-label')} ${box.width}x${box.height}`)
    // 横にはみ出している要素や、横に動いてしまう欄
    const wide = [...document.querySelectorAll('body *:not(.sr-only)')]
      .filter(shown)
      .filter((el) => {
        const box = el.getBoundingClientRect()
        const scrolls = ['auto', 'scroll'].includes(getComputedStyle(el).overflowX)
        return box.right > innerWidth + 0.5 || box.left < -0.5 || (scrolls && el.scrollWidth > el.clientWidth + 1)
      })
      .map((el) => `${el.tagName}.${el.className}`)
    // 標準の短い語が、語の途中で割れていない(文字の行が1つだけ)
    const lines = (el) => {
      const tops = new Set()
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const range = document.createRange()
        range.selectNodeContents(node)
        for (const q of range.getClientRects()) tops.add(Math.round((q.top + q.bottom) / 2 / 10))
      }
      return tops.size
    }
    const broken = [...document.querySelectorAll('.hole, .chip-text, .word .pill, .option strong, .card p, .tag, .not-yet, .others button, .header h1')]
      .filter(shown)
      .filter((el) => !/\s/.test(el.textContent.trim()) && lines(el) > 1)
      .map((el) => `${el.className} ${el.textContent}`)
    const guide = document.querySelector('[data-testid=guide]')
    const g = guide.getBoundingClientRect()
    return {
      broken,
      small,
      wide,
      overflow: document.documentElement.scrollWidth - innerWidth,
      guideVisible: shown(guide) && g.top >= 0 && g.bottom <= innerHeight,
    }
  })
  assert.deepEqual(result.broken, [], `${label}: 語の途中で割れている`)
  assert.deepEqual(result.small, [], `${label}: 小さい押す所`)
  assert.deepEqual(result.wide, [], `${label}: 横にはみ出す`)
  assert.ok(result.overflow <= 0, `${label}: 横スクロール`)
  return result
}

await runChecks(
  VIEWPORTS.map((viewport) => [
    `画面 ${viewport.width}x${viewport.height}`,
    async ({ open }) => {
      const page = await open({ viewport })
      const check = async (label) => assert.ok((await inspect(page, label)).guideVisible, `${label}: 案内が見えない`)
      await check('何も決めていない')

      // 決める欄のそれぞれ
      const entries = [
        ...['who', 'where', 'count'].map((id) => `.hit[data-item=${id}] >> nth=0`),
        ...['how', 'then'].map((id) => `[data-hole=${id}]`),
        ...['name', 'look', 'motion', 'feel', 'time', 'end'].map((id) => `[data-chip=${id}]`),
      ]
      for (const selector of entries) {
        await page.locator(selector).click()
        await check(`決める欄 ${selector}`)
      }

      // ファイル欄(狭い画面は全面に開くので、案内は隠れる)
      await openFileView(page)
      await inspect(page, 'ファイル欄')
      await page.getByRole('button', { name: 'みほん' }).first().click()
      await check('みほん')

      await page.locator('[data-hole=then]').click()
      await page.locator('[data-value=鳴いて出てくる]').click()
      await page.getByRole('button', { name: 'あそぶ' }).click()
      assert.equal(await spots(page).count(), 6)
      await check('遊んでいる')
    },
  ]),
)
