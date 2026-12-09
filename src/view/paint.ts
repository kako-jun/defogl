// 描く物の一覧 → canvas

import { paintBackdrop } from './backdrop'
import { paintCharacter, paintSpot } from './character'
import type { Colors } from './colors'
import { outlinePath, paintDashed, paintFog, paintHaze, paintLabel, paintStripes, roundRect, softDot } from './fog'
import { WIDTH, center, type Rect } from './layout'
import type { Draw } from './scene'
import { shorten } from './shorten'

/** 重ねる順。隠れ場所は子たちの手前に描いて、体を隠す */
function layer(d: Draw): number {
  if (d.over) return 20 + baseLayer(d)
  if (d.front) return d.type === 'glow' ? 2.5 : d.type === 'bubble' ? 3.8 : 3.5
  return baseLayer(d)
}

function baseLayer(d: Draw): number {
  switch (d.type) {
    case 'haze':
      return -1
    case 'fog':
      return d.clearing ? 8 : d.item === 'where' ? 0 : d.style === 'rings' ? 0.5 : 4
    case 'glow':
      return 0.5
    case 'character':
      return 1
    case 'spot':
      return 2
    case 'tag':
    case 'shadows':
      return 3
    case 'panel':
    case 'hud':
    case 'clock':
      return 4
    case 'text':
    case 'hand':
    case 'bubble':
    case 'dash':
    case 'hanamaru':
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
  // いちばん小さくしても入らなければ、つぶさずに「…」で切る
  let shown = text
  for (let max = [...text].length - 1; ctx.measureText(shown).width > rect.w - 12 && max > 1; max--) {
    shown = shorten(text, max)
  }
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const { x, y } = center(rect)
  ctx.fillText(shown, x, y, rect.w - 12)
}

function paintOne(ctx: CanvasRenderingContext2D, d: Draw, colors: Colors, font: string) {
  switch (d.type) {
    case 'haze':
      paintHaze(ctx, d.alpha, d.phase, colors)
      break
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
    case 'shadows': {
      const base = ctx.getTransform()
      for (const b of d.blobs) {
        ctx.globalAlpha = b.alpha
        // 丸っこい影。耳などの形は出さない
        ctx.translate(b.x, b.y)
        ctx.scale(0.85, 1.1)
        softDot(ctx, 0, 0, b.r * 1.35, colors['art-hill-far'])
        ctx.setTransform(base)
      }
      break
    }
    case 'panel':
      ctx.fillStyle = colors.surface
      roundRect(ctx, d.rect, 28)
      ctx.fill()
      ctx.strokeStyle = colors.line
      ctx.lineWidth = 2
      ctx.stroke()
      break
    case 'hud':
      ctx.fillStyle = colors.surface
      roundRect(ctx, d.rect, d.rect.h / 2)
      ctx.fill()
      ctx.strokeStyle = colors.line
      ctx.lineWidth = 2
      ctx.stroke()
      fitText(ctx, d.text, d.rect, d.rect.h > 50 ? 36 : 28, colors.text, font)
      break
    case 'dashed':
      paintDashed(ctx, d.rect, d.outline, colors)
      break
    case 'stripes':
      paintStripes(ctx, d.rect, d.outline, colors)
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
    case 'hand': {
      // 人さし指を立てた手。さわる=つつく、ながくおす=押したまま輪、なでる=左右
      const dx = d.action === 'stroke' ? Math.sin(d.beat * Math.PI) * 20 : 0
      const dy = d.action === 'tap' ? -Math.max(0, Math.sin(d.beat * Math.PI * 2)) * 14 : 0
      if (d.action === 'hold') {
        ctx.strokeStyle = colors.accent
        ctx.lineWidth = 4
        ctx.beginPath()
        ctx.arc(d.x - 10, d.y - 30, 10 + d.beat * 8, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.translate(d.x + dx, d.y + dy)
      ctx.rotate(-0.4)
      ctx.fillStyle = colors['art-white']
      ctx.strokeStyle = colors['art-eye']
      ctx.lineWidth = 5
      ctx.lineJoin = 'round'
      // 先に全部の輪郭を引いてから塗ると、重なりが1つの手になる
      const parts = [
        { x: -13, y: -42, w: 17, h: 56 },
        { x: 2, y: -8, w: 15, h: 30 },
        { x: 15, y: -4, w: 15, h: 28 },
        { x: -27, y: 4, w: 24, h: 17 },
        { x: -13, y: 6, w: 43, h: 32 },
      ]
      for (const part of parts) {
        roundRect(ctx, part, 8)
        ctx.stroke()
      }
      for (const part of parts) {
        roundRect(ctx, part, 8)
        ctx.fill()
      }
      break
    }
    case 'dash':
      ctx.strokeStyle = colors['art-line']
      ctx.lineWidth = 5
      ctx.lineCap = 'round'
      ctx.beginPath()
      for (const [dy, length] of [[-24, 30], [0, 44], [24, 26]]) {
        ctx.moveTo(d.x - length, d.y + dy)
        ctx.lineTo(d.x, d.y + dy)
      }
      ctx.stroke()
      break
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
      ctx.globalAlpha = d.alpha
      ctx.strokeStyle = colors.accent
      ctx.lineWidth = 5
      outlinePath(ctx, { x: d.rect.x + 2.5, y: d.rect.y + 2.5, w: d.rect.w - 5, h: d.rect.h - 5 }, d.outline)
      ctx.stroke()
      break
  }
}

export function paintScene(ctx: CanvasRenderingContext2D, draws: Draw[], colors: Colors, font: string) {
  paintBackdrop(ctx, colors)
  for (const d of [...draws].sort((a, b) => layer(a) - layer(b))) {
    ctx.save()
    paintOne(ctx, d, colors, font)
    ctx.restore()
  }
}
