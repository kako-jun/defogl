// 動きを減らす設定では、言葉の浮遊ともやの揺らぎが止まる

import assert from 'node:assert/strict'
import { runChecks } from './lib.mjs'

async function sample(page) {
  await page.locator('[data-hole=who]').click()
  const animation = await page.locator('.word .pill').first().evaluate((el) => getComputedStyle(el).animationName)
  const picture = () => page.locator('.stage canvas').evaluate((el) => el.toDataURL())
  await page.waitForTimeout(200)
  const first = await picture()
  await page.waitForTimeout(1200)
  return { animation, moved: first !== (await picture()) }
}

await runChecks([
  [
    'ふつうの設定では動く',
    async ({ open }) => {
      assert.deepEqual(await sample(await open({ reducedMotion: 'no-preference' })), { animation: 'float', moved: true })
    },
  ],
  [
    '動きを減らす設定では止まる',
    async ({ open }) => {
      assert.deepEqual(await sample(await open({ reducedMotion: 'reduce' })), { animation: 'none', moved: false })
    },
  ],
])
