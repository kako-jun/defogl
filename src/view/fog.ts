// もや・破線・札・縞(docs/prototype.md 3章)
// ぼかしは、小さく縮めた画面に描いてから拡大して作る(canvas の filter は使わない)

import type { Colors } from './colors'
import { HEIGHT, WIDTH, center, type Rect } from './layout'
import { seeded } from './random'
import type { Draw, Outline } from './scene'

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
  gradient.addColorStop(0.35, `${color}d8`)
  gradient.addColorStop(1, `${color}00`)
  ctx.fillStyle = gradient
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

/** 横に伸びた、縁の消えるかたまり */
function wisp(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(rx / ry, 1)
  softDot(ctx, 0, 0, ry, color)
  ctx.restore()
}

/** ぼけた塊を、小さい画面に描いて拡大する。四角い縁が出ないように、塊は内側に収める */
function mist(ctx: CanvasRenderingContext2D, rect: Rect, color: string, seed: number, phase: number, alpha: number) {
  small ??= document.createElement('canvas')
  const w = Math.max(8, Math.ceil(rect.w / SHRINK))
  const h = Math.max(8, Math.ceil(rect.h / SHRINK))
  small.width = w
  small.height = h
  const s = small.getContext('2d')!
  const random = seeded(seed)
  for (let i = 0; i < 9; i++) {
    const turn = phase * Math.PI * 2 + random() * Math.PI * 2
    const ry = h * (0.2 + random() * 0.14)
    const rx = Math.min(w * 0.36, ry * (1.2 + random() * 0.8))
    const x = rx + random() * (w - rx * 2) + Math.cos(turn) * w * 0.06
    const y = ry + random() * (h - ry * 2) + Math.sin(turn) * h * 0.05
    s.globalAlpha = 0.34 + random() * 0.3
    wisp(s, Math.min(w - rx, Math.max(rx, x)), Math.min(h - ry, Math.max(ry, y)), rx, ry, color)
  }
  // 真ん中は薄く つなげる
  s.globalAlpha = 0.5
  wisp(s, w / 2, h / 2, w * 0.42, h * 0.36, color)
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(small, rect.x, rect.y, rect.w, rect.h)
  ctx.restore()
}

/** 景色全体にかかる、うっすらしたもや。横に長い帯がゆっくり流れる */
export function paintHaze(ctx: CanvasRenderingContext2D, alpha: number, phase: number, colors: Colors) {
  ctx.save()
  ctx.globalAlpha = 0.1 * alpha
  ctx.fillStyle = colors.fog
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  const drift = Math.sin(phase * Math.PI * 2) * 40
  for (const [x, y, rx, ry, strength, way] of [
    [200, 222, 420, 44, 0.5, 1],
    [640, 262, 380, 52, 0.42, -1],
    [300, 380, 460, 50, 0.34, -1],
    [660, 430, 340, 46, 0.3, 1],
    [220, 560, 430, 62, 0.36, 1],
    [610, 575, 380, 56, 0.34, -1],
    [420, 150, 300, 28, 0.26, -1],
  ]) {
    ctx.globalAlpha = strength * alpha
    wisp(ctx, x + drift * way, y, rx, ry, colors.fog)
  }
  ctx.restore()
}

/** からだの色がまだ分からないとき: もやの色のまだら(砂嵐のような粒にはしない) */
export function mottle(ctx: CanvasRenderingContext2D, rect: Rect, colors: Colors, seed: number) {
  const random = seeded(seed)
  ctx.save()
  for (let i = 0; i < 16; i++) {
    ctx.globalAlpha = 0.45 + random() * 0.4
    const color = i % 2 ? colors['fog-text'] : colors.fog
    softDot(ctx, rect.x + random() * rect.w, rect.y + random() * rect.h, rect.w * (0.14 + random() * 0.14), color)
  }
  ctx.restore()
}

/** どの方向にも同じように膨らんで縮む輪(向きや速さをほのめかさない) */
function rings(ctx: CanvasRenderingContext2D, rect: Rect, colors: Colors, phase: number) {
  const { x, y } = center(rect)
  const breath = Math.sin(phase * Math.PI * 2) * 7
  ctx.strokeStyle = colors['fog-text']
  ctx.lineWidth = 3
  for (let i = 1; i <= 2; i++) {
    ctx.globalAlpha = 0.5 / i
    ctx.beginPath()
    ctx.arc(x, y - 18, 68 + i * 12 + breath, 0, Math.PI * 2)
    ctx.stroke()
  }
}

export function paintFog(ctx: CanvasRenderingContext2D, fog: Fog, colors: Colors) {
  const { rect } = fog
  const seed = hash(fog.item) + Math.round(rect.x * 3 + rect.y)
  ctx.save()
  if (fog.style === 'rings') rings(ctx, rect, colors, fog.phase)
  else {
    const tinted = fog.tint && fog.tint !== 'unknown' && fog.tint !== 'plain'
    mist(ctx, rect, tinted ? tintColor(fog.tint!, colors) : colors.fog, seed, fog.phase, fog.alpha)
    // 雲の芯に、明るい色を重ねて ふわっとさせる
    if (!tinted) {
      const core = { x: rect.x + rect.w * 0.15, y: rect.y + rect.h * 0.08, w: rect.w * 0.7, h: rect.h * 0.7 }
      mist(ctx, core, colors['fog-text'], seed + 1, 1 - fog.phase, fog.alpha * 0.4)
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

export function outlinePath(ctx: CanvasRenderingContext2D, rect: Rect, outline: Outline) {
  if (outline === 'pill') {
    roundRect(ctx, rect, 28)
    return
  }
  const { x, y } = center(rect)
  ctx.beginPath()
  ctx.ellipse(x, y, rect.w / 2, rect.h / 2, 0, 0, Math.PI * 2)
}

export function paintDashed(ctx: CanvasRenderingContext2D, rect: Rect, outline: Outline, colors: Colors) {
  ctx.save()
  ctx.strokeStyle = colors['fog-text']
  ctx.lineWidth = 2.5
  ctx.lineCap = 'round'
  ctx.setLineDash([8, 10])
  outlinePath(ctx, { x: rect.x + 3, y: rect.y + 3, w: rect.w - 6, h: rect.h - 6 }, outline)
  ctx.stroke()
  ctx.restore()
}

export function paintStripes(ctx: CanvasRenderingContext2D, rect: Rect, outline: Outline, colors: Colors) {
  ctx.save()
  outlinePath(ctx, rect, outline)
  ctx.clip()
  ctx.strokeStyle = colors.text
  ctx.globalAlpha = 0.3
  ctx.lineWidth = 2
  for (let x = rect.x - rect.h; x < rect.x + rect.w; x += 14) {
    ctx.beginPath()
    ctx.moveTo(x, rect.y + rect.h)
    ctx.lineTo(x + rect.h, rect.y)
    ctx.stroke()
  }
  ctx.restore()
}

/** 文字の札。(x, y) が中心 */
export function paintLabel(
  ctx: CanvasRenderingContext2D,
  label: Extract<Draw, { type: 'label' }>,
  colors: Colors,
  font: string,
) {
  ctx.save()
  const size = label.small ? 20 : 28
  ctx.font = `600 ${size}px ${font}`
  const w = ctx.measureText(label.text).width + (label.small ? 18 : 30)
  const h = size + (label.small ? 10 : 16)
  const x = Math.min(WIDTH - w - 4, Math.max(4, label.x - w / 2))
  const y = Math.min(HEIGHT - h - 2, Math.max(2, label.y - h / 2))
  ctx.fillStyle = colors.bg
  roundRect(ctx, { x, y, w, h }, h / 2)
  ctx.fill()
  ctx.strokeStyle = colors.fog
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.fillStyle = colors['fog-text']
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label.text, x + w / 2, y + h / 2 + 1)
  ctx.restore()
}
