// 景色の下地: 夕方の空・月・遠くの丘・地面。
// 隠れ場所の候補(草むら・はこ・木)や生き物の形は、ここには描かない

import type { Colors } from './colors'
import { HEIGHT, WIDTH } from './layout'
import { seeded } from './random'

export function paintBackdrop(ctx: CanvasRenderingContext2D, colors: Colors) {
  const sky = ctx.createLinearGradient(0, 0, 0, 260)
  sky.addColorStop(0, colors['art-sky'])
  sky.addColorStop(1, colors['art-sky-low'])
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  const random = seeded(3)
  ctx.fillStyle = colors['art-star']
  for (let i = 0; i < 46; i++) {
    ctx.globalAlpha = 0.25 + random() * 0.55
    ctx.beginPath()
    ctx.arc(random() * WIDTH, random() * 190, 1 + random() * 1.8, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1

  // 月
  ctx.fillStyle = colors['art-moon']
  ctx.beginPath()
  ctx.arc(520, 82, 36, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = colors['art-moon-shade']
  for (const [x, y, r] of [[508, 70, 7], [534, 92, 10], [514, 98, 4]]) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }

  const land = (color: string, top: [number, number][]) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(0, HEIGHT)
    ctx.lineTo(0, top[0][1])
    for (let i = 1; i < top.length; i++) {
      const [px, py] = top[i - 1]
      const [x, y] = top[i]
      ctx.bezierCurveTo(px + (x - px) / 2, py, px + (x - px) / 2, y, x, y)
    }
    ctx.lineTo(WIDTH, HEIGHT)
    ctx.fill()
  }
  land(colors['art-hill-far'], [[0, 214], [150, 168], [330, 226], [540, 160], [800, 220]])
  land(colors['art-hill'], [[0, 232], [220, 258], [430, 214], [650, 250], [800, 226]])
  land(colors['art-ground'], [[0, 300], [260, 282], [520, 304], [800, 284]])
  land(colors['art-ground-near'], [[0, 430], [200, 404], [430, 440], [640, 412], [800, 432]])
}
