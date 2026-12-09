// e2e 共通の土台: dist/ の静的配信・Chromium の起動・検査の実行。
// 事前に `npm run build` で dist/ を作っておくこと。

import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const DIST_DIR = fileURLToPath(new URL('../dist', import.meta.url))
const CONTENT_TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' }

/** 画面の大きさ(docs/prototype.md 7章) */
export const VIEWPORTS = [
  { name: 'phone-portrait', width: 390, height: 844 },
  { name: 'phone-landscape', width: 844, height: 390 },
  { name: 'pc', width: 1280, height: 800 },
]

/** dist/ を空きポートで配信する */
export function startServer() {
  const server = http.createServer((req, res) => {
    let pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    if (pathname.endsWith('/')) pathname += 'index.html'
    const filePath = path.join(DIST_DIR, path.normalize(pathname))
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404)
      res.end('not found')
      return
    }
    res.writeHead(200, {
      'Content-Type': CONTENT_TYPES[path.extname(filePath)] ?? 'application/octet-stream',
      'Cache-Control': 'no-cache',
    })
    fs.createReadStream(filePath).pipe(res)
  })
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}/` }))
  })
}

/** 検査を順に実行する。サーバーとブラウザは、失敗しても必ず止める */
export async function runChecks(checks) {
  const { server, url } = await startServer()
  let browser
  let failed = 0
  try {
    const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH
    browser = await chromium.launch(executablePath ? { executablePath } : {})
    for (const [name, check] of checks) {
      const contexts = []
      const errors = []
      /** 新しい(保存の無い)ページを開く */
      const open = async (options = {}) => {
        const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...options })
        contexts.push(context)
        const page = await context.newPage()
        page.setDefaultTimeout(8000)
        page.on('pageerror', (e) => errors.push(String(e)))
        page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
        await page.goto(url)
        return page
      }
      try {
        await check({ open, url })
        if (errors.length) throw new Error(`ページのエラー: ${errors.join(' / ')}`)
        console.log(`ok   ${name}`)
      } catch (e) {
        failed += 1
        console.error(`NG   ${name}\n     ${e.stack ?? e}`)
      } finally {
        for (const context of contexts) await context.close()
      }
    }
  } finally {
    await browser?.close()
    server.close()
  }
  if (failed > 0) process.exitCode = 1
}

/** ファイル欄を出す(閉じていれば開く) */
export async function openFileView(page) {
  if ((await page.locator('.file').count()) > 0) return
  await page.getByRole('button', { name: /^ファイル(を見る)?$/ }).click()
  await page.locator('.file').waitFor()
}

export const spots = (page) => page.locator('[data-spot]')

/** 隠れ場所を順にさわって、全部見つける */
export async function findAll(page) {
  for (let spot = 0; spot < 6; spot++) {
    const target = page.locator(`[data-spot="${spot}"]`)
    if ((await target.count()) === 0) break
    await target.click()
  }
}
