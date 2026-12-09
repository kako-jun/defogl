// もや・破線・札・縞(docs/prototype.md 3章)
// ぼかしは、小さく縮めた画面に描いてから拡大して作る(canvas の filter は使わない)

import type { Colors } from './colors'
import { center, type Rect } from './layout'
import { seeded } from './random'
import type { Draw } from './scene'

type Fog = Extract<Draw, { type: 'fog' }>

const SHRINK = 6
let small: HTMLCanvasElement | null = null

export function roundRect(ctx: CanvasRenderingContext2D, r: Rect, radius: number) {
  const k = Math.min(radius, r.w / 2, r.h / 2)
  ctx.beginPath()
  ctx.moveTo(r.x + k, r.y)
  ctx.arcTo(r.x + r.w, r.y, r.x + r.w, r.y + r.h, k)
  ctx.arcTo(r.x + r.w, r.y + r.h, r.x, r.y + r.h, k)
  ctx.arcTo(r.x, r.y + r.h, r.x, r.y, k)
  ctx.arcTo(r.x, r.y, r.x + r.w, r.y, k)
  ctx.closePath()
}

const hash = (text: string) => [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7)

/** 縁が消えていく丸 */
export function softDot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, r)
  gradient.addColorStop(0, color)
  gradient.addColorStop(0.45, color)
  gradient.addColorStop(1, `${color}00`)
  ctx.fillStyle = gradient
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

/** ぼけた塊を、小さい画面に描いて拡大する */
function mist(ctx: CanvasRenderingContext2D, rect: Rect, color: string, seed: number, phase: number, alpha: number) {
  small ??= document.createElement('canvas')
  const w = Math.max(4, Math.ceil(rect.w / SHRINK))
  const h = Math.max(4, Math.ceil(rect.h / SHRINK))
  small.width = w
  small.height = h
  const s = small.getContext('2d')!
  const random = seeded(seed)
  const blobs = Math.max(7, Math.round(rect.w / 40))
  for (let i = 0; i < blobs; i++) {
    const turn = phase * Math.PI * 2 + random() * Math.PI * 2
    const x = w * (0.18 + random() * 0.64) + Math.cos(turn) * w * 0.06
    const y = h * (0.22 + random() * 0.56) + Math.sin(turn) * h * 0.08
    const r = Math.min(w, h) * (0.26 + random() * 0.22)
    s.globalAlpha = 0.34 + random() * 0.34
    softDot(s, x, y, r, color)
  }
  ctx.save()
  roundRect(ctx, rect, 18)
  ctx.clip()
  ctx.globalAlpha = alpha
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(small, rect.x, rect.y, rect.w, rect.h)
  ctx.restore()
}

/** 灰色の粒 */
export function grain(ctx: CanvasRenderingContext2D, rect: Rect, colors: Colors, seed: number, phase: number) {
  const random = seeded(seed)
  const count = Math.round((rect.w * rect.h) / 110)
  for (let i = 0; i < count; i++) {
    const turn = phase * Math.PI * 2 + random() * Math.PI * 2
    ctx.fillStyle = random() < 0.5 ? colors['art-grain'] : colors['art-grain-2']
    ctx.fillRect(rect.x + random() * rect.w + Math.cos(turn) * 2, rect.y + random() * rect.h + Math.sin(turn) * 2, 6, 6)
  }
}

/** どの方向にも同じように膨らんで縮む輪(向きや速さをほのめかさない) */
function rings(ctx: CanvasRenderingContext2D, rect: Rect, colors: Colors, phase: number) {
  const { x, y } = center(rect)
  const base = Math.min(rect.w, rect.h) * 0.2
  const breath = Math.sin(phase * Math.PI * 2) * 6
  ctx.strokeStyle = colors.fog
  ctx.fillStyle = colors.fog
  ctx.beginPath()
  ctx.arc(x, y - 12, base * 0.8, 0, Math.PI * 2)
  ctx.globalAlpha *= 0.45
  ctx.fill()
  ctx.lineWidth = 3
  for (let i = 1; i <= 2; i++) {
    ctx.beginPath()
    ctx.arc(x, y - 12, base * 0.8 + i * 13 + breath, 0, Math.PI * 2)
    ctx.stroke()
  }
}

/** もやの手形の枠 */
function hand(ctx: CanvasRenderingContext2D, rect: Rect, colors: Colors) {
  ctx.save()
  // 札の左に置く
  ctx.translate(rect.x + 26, rect.y + 46)
  ctx.scale(0.85, 0.85)
  const x = 0
  const y = 0
  ctx.strokeStyle = colors['fog-text']
  ctx.lineWidth = 2.5
  ctx.setLineDash([5, 4])
  for (let i = 0; i < 4; i++) {
    roundRect(ctx, { x: x - 18 + i * 10, y: y - 26 + Math.abs(i - 1.5) * 5, w: 9, h: 26 }, 5)
    ctx.stroke()
  }
  roundRect(ctx, { x: x - 20, y: y - 2, w: 41, h: 28 }, 12)
  ctx.stroke()
  ctx.restore()
}

export function paintFog(ctx: CanvasRenderingContext2D, fog: Fog, colors: Colors) {
  const { rect } = fog
  const seed = hash(fog.item) + Math.round(rect.x)
  const color = fog.tint && fog.tint !== 'unknown' && fog.tint !== 'plain' ? tintColor(fog.tint, colors) : colors.fog
  ctx.save()
  ctx.globalAlpha = fog.alpha
  mist(ctx, rect, color, seed, fog.phase, fog.alpha * (fog.kind === 'thing' ? 1 : 0.75))
  if (!fog.clearing) {
    if (fog.item === 'name') {
      // 文字の代わりに、ぼけた四角の並び
      for (let i = 0; i < 4; i++) {
        mist(ctx, { x: rect.x + 44 + i * 44, y: rect.y + 8, w: 40, h: 48 }, colors['fog-text'], seed + i, fog.phase, 0.9)
      }
    } else if (fog.item === 'look') {
      ctx.save()
      roundRect(ctx, { x: rect.x + 38, y: rect.y + 24, w: rect.w - 76, h: rect.h - 76 }, 24)
      ctx.clip()
      grain(ctx, rect, colors, seed, fog.phase)
      ctx.restore()
    } else if (fog.kind === 'motion') {
      rings(ctx, rect, colors, fog.phase)
    } else if (fog.item === 'how') {
      hand(ctx, rect, colors)
    }
  }
  ctx.restore()
}

function tintColor(look: string, colors: Colors): string {
  if (look === 'white') return colors['art-white']
  if (look === 'black') return colors['art-black']
  if (look === 'brown') return colors['art-brown']
  if (look === 'calico') return colors['art-orange']
  return colors['art-stripe']
}

export function paintDashed(ctx: CanvasRenderingContext2D, rect: Rect, colors: Colors) {
  ctx.save()
  ctx.strokeStyle = colors['fog-text']
  ctx.lineWidth = 2
  ctx.setLineDash([10, 8])
  roundRect(ctx, { x: rect.x + 3, y: rect.y + 3, w: rect.w - 6, h: rect.h - 6 }, 16)
  ctx.stroke()
  ctx.restore()
}

export function paintStripes(ctx: CanvasRenderingContext2D, rect: Rect, colors: Colors) {
  ctx.save()
  roundRect(ctx, rect, 16)
  ctx.clip()
  ctx.strokeStyle = colors.text
  ctx.globalAlpha = 0.22
  ctx.lineWidth = 2
  for (let x = rect.x - rect.h; x < rect.x + rect.w; x += 14) {
    ctx.beginPath()
    ctx.moveTo(x, rect.y + rect.h)
    ctx.lineTo(x + rect.h, rect.y)
    ctx.stroke()
  }
  ctx.restore()
}

/** 文字の札 */
export function paintLabel(
  ctx: CanvasRenderingContext2D,
  label: Extract<Draw, { type: 'label' }>,
  colors: Colors,
  font: string,
) {
  const { place, text } = label
  // どうすると の札は、左の手形をよける
  const aside = label.item === 'how' && place === 'bottom' ? 46 : 0
  const rect = { ...label.rect, x: label.rect.x + aside, w: label.rect.w - aside }
  ctx.save()
  // 右上の札は、値の絵や文字にかぶらないように小さくする
  let size = place === 'top' ? 20 : 27
  ctx.font = `600 ${size}px ${font}`
  const max = rect.w - 16
  while (ctx.measureText(text).width + 20 > max && size > 18) {
    size -= 1
    ctx.font = `600 ${size}px ${font}`
  }
  const w = Math.min(max, ctx.measureText(text).width + 20)
  const h = size + (place === 'top' ? 8 : 12)
  const x = place === 'top' ? rect.x + rect.w - w - 8 : rect.x + (rect.w - w) / 2
  const y = place === 'top' ? rect.y + 3 : place === 'bottom' ? rect.y + rect.h - h - 8 : rect.y + (rect.h - h) / 2
  ctx.fillStyle = colors.bg
  roundRect(ctx, { x, y, w, h }, 8)
  ctx.fill()
  ctx.strokeStyle = colors.line
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.fillStyle = colors['fog-text']
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + w / 2, y + h / 2 + 1, w - 8)
  ctx.restore()
}
