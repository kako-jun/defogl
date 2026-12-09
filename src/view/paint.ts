// 描く物の一覧 → canvas

import { paintCharacter, paintSpot } from './character'
import type { Colors } from './colors'
import { paintDashed, paintFog, paintLabel, paintStripes, roundRect, softDot } from './fog'
import { HEIGHT, WIDTH, center, type Rect } from './layout'
import type { Draw } from './scene'

/** 重ねる順。隠れ場所は子たちの手前に描いて、体を隠す */
function layer(d: Draw): number {
  if (d.over) return 20 + baseLayer(d)
  if (d.front) return d.type === 'glow' ? 2.5 : d.type === 'bubble' ? 3.8 : 3.5
  return baseLayer(d)
}

function baseLayer(d: Draw): number {
  switch (d.type) {
    case 'glow':
    case 'bubble':
    case 'hanamaru':
      return 5
    case 'fog':
      return d.clearing ? 8 : d.item === 'where' ? 0 : 4
    case 'character':
      return 1
    case 'spot':
      return 2
    case 'tag':
    case 'shadows':
      return 3
    case 'frame':
    case 'swatch':
    case 'plane':
    case 'ball':
      return 4
    case 'clock':
    case 'text':
      return 5
    case 'stripes':
      return 6
    case 'dashed':
      return 7
    case 'label':
      return 9
    case 'highlight':
      return 10
  }
}

/** 幅に収まる大きさで1行の文字を書く */
function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  rect: Rect,
  size: number,
  color: string,
  font: string,
) {
  let s = size
  ctx.font = `600 ${s}px ${font}`
  while (ctx.measureText(text).width > rect.w - 12 && s > 14) {
    s -= 1
    ctx.font = `600 ${s}px ${font}`
  }
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const { x, y } = center(rect)
  ctx.fillText(text, x, y, rect.w - 12)
}

function paintOne(ctx: CanvasRenderingContext2D, d: Draw, colors: Colors, font: string) {
  switch (d.type) {
    case 'bubble': {
      ctx.font = `700 28px ${font}`
      const w = Math.min(220, ctx.measureText(d.text).width + 28)
      const box = { x: Math.min(d.x - w / 2, WIDTH - w - 4), y: d.y - 22, w, h: 44 }
      ctx.fillStyle = colors.text
      roundRect(ctx, box, 18)
      ctx.fill()
      fitText(ctx, d.text, box, 28, colors.bg, font)
      break
    }
    case 'glow':
      ctx.strokeStyle = colors.accent
      ctx.lineWidth = 5
      ctx.beginPath()
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2
        ctx.moveTo(d.x + Math.cos(a) * d.r, d.y + Math.sin(a) * d.r)
        ctx.lineTo(d.x + Math.cos(a) * (d.r + 16), d.y + Math.sin(a) * (d.r + 16))
      }
      ctx.stroke()
      break
    case 'hanamaru': {
      const { x, y } = center(d.rect)
      ctx.strokeStyle = colors['art-pink']
      ctx.lineWidth = 8
      ctx.lineCap = 'round'
      ctx.beginPath()
      for (let i = 0; i <= 200; i++) {
        const t = i / 200
        const r = 6 + t * 46
        const a = t * Math.PI * 6
        ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
      }
      ctx.stroke()
      ctx.beginPath()
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        ctx.moveTo(x + Math.cos(a - 0.39) * 58, y + Math.sin(a - 0.39) * 58)
        ctx.quadraticCurveTo(x + Math.cos(a) * 94, y + Math.sin(a) * 94, x + Math.cos(a + 0.39) * 58, y + Math.sin(a + 0.39) * 58)
      }
      ctx.stroke()
      break
    }
    case 'spot':
      paintSpot(ctx, d.rect, d.place, colors)
      break
    case 'character':
      paintCharacter(ctx, d, colors)
      break
    case 'fog':
      paintFog(ctx, d, colors)
      break
    case 'shadows':
      for (const b of d.blobs) {
        ctx.globalAlpha = b.alpha
        softDot(ctx, b.x, b.y, b.r * 1.25, colors.fog)
      }
      break
    case 'frame':
      ctx.fillStyle = colors.surface
      roundRect(ctx, { x: d.rect.x + 4, y: d.rect.y + 4, w: d.rect.w - 8, h: d.rect.h - 8 }, 14)
      ctx.fill()
      ctx.strokeStyle = colors.line
      ctx.lineWidth = 2
      ctx.stroke()
      break
    case 'dashed':
      paintDashed(ctx, d.rect, colors)
      break
    case 'stripes':
      paintStripes(ctx, d.rect, colors)
      break
    case 'label':
      paintLabel(ctx, d, colors, font)
      break
    case 'tag': {
      const box = { x: d.x - d.w / 2, y: d.y - 23, w: d.w, h: 46 }
      ctx.fillStyle = colors['surface-2']
      roundRect(ctx, box, 16)
      ctx.fill()
      ctx.strokeStyle = colors.accent
      ctx.lineWidth = 2.5
      ctx.stroke()
      fitText(ctx, d.text, box, 26, colors.text, font)
      break
    }
    case 'text':
      fitText(ctx, d.text, d.rect, d.size, colors.text, font)
      break
    case 'swatch': {
      const { x, y } = center(d.rect)
      paintCharacter(ctx, { who: d.who, look: d.look, x, y: y - 20, r: 40, clipBottom: y + 24, squashX: 1, squashY: 1 }, colors)
      break
    }
    case 'plane': {
      const box = { x: d.rect.x + 40, y: d.rect.y + 22, w: d.rect.w - 80, h: d.rect.w - 80 }
      ctx.fillStyle = colors.surface
      roundRect(ctx, box, 10)
      ctx.fill()
      ctx.strokeStyle = colors.line
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.fillStyle = colors.accent
      ctx.beginPath()
      ctx.arc(box.x + 12 + d.x * (box.w - 24), box.y + box.h - 12 - d.y * (box.h - 24), 11, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    case 'ball': {
      const { x } = center(d.rect)
      const floor = d.rect.y + 128
      ctx.translate(x, floor)
      ctx.scale(d.squashX, d.squashY)
      ctx.fillStyle = colors.accent
      ctx.beginPath()
      ctx.arc(0, -46, 46, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    case 'clock': {
      const { x, y } = center(d.rect)
      ctx.strokeStyle = colors.text
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.arc(x, y, d.rect.w / 2 - 3, 0, Math.PI * 2)
      ctx.moveTo(x, y - 15)
      ctx.lineTo(x, y)
      ctx.lineTo(x + 11, y + 6)
      ctx.stroke()
      break
    }
    case 'highlight':
      ctx.strokeStyle = colors.accent
      ctx.lineWidth = 5
      roundRect(ctx, { x: d.rect.x + 2.5, y: d.rect.y + 2.5, w: d.rect.w - 5, h: d.rect.h - 5 }, 16)
      ctx.stroke()
      break
  }
}

export function paintScene(ctx: CanvasRenderingContext2D, draws: Draw[], colors: Colors, font: string) {
  ctx.fillStyle = colors['art-sky']
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  ctx.fillStyle = colors['art-ground']
  ctx.fillRect(0, 300, WIDTH, HEIGHT - 300)
  for (const d of [...draws].sort((a, b) => layer(a) - layer(b))) {
    ctx.save()
    paintOne(ctx, d, colors, font)
    ctx.restore()
  }
}
