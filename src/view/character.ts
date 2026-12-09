// 隠れる子たちと隠れ場所の絵(コードで描く図形)

import type { Colors } from './colors'
import { mottle, roundRect } from './fog'
import type { Rect } from './layout'
import { seeded } from './random'
import type { Look, Place, Who } from './scene'

const circle = (path: Path2D, x: number, y: number, r: number) => {
  path.moveTo(x + r, y)
  path.arc(x, y, r, 0, Math.PI * 2)
}

/** 体の輪郭。中心 (0,0)、頭の半径 r */
function silhouette(who: Who | null, r: number, whole: boolean): Path2D[] {
  const parts: Path2D[] = []
  const part = () => {
    const p = new Path2D()
    parts.push(p)
    return p
  }
  if (who === null) {
    circle(part(), 0, 0, r)
    return parts
  }
  if (who === 'ghost') {
    const p = part()
    p.moveTo(-r, r * 1.1)
    p.lineTo(-r, -r * 0.1)
    p.arc(0, -r * 0.1, r, Math.PI, 0)
    p.lineTo(r, r * 1.1)
    for (let i = 0; i < 4; i++) {
      const x = r - (i + 0.5) * (r / 2)
      p.quadraticCurveTo(x, r * 0.7, x - r / 4, r * 1.1)
    }
    p.closePath()
    return parts
  }
  if (who === 'cat') {
    for (const side of [-1, 1]) {
      const ear = part()
      ear.moveTo(side * r * 0.92, -r * 0.35)
      ear.lineTo(side * r * 0.78, -r * 1.22)
      ear.lineTo(side * r * 0.18, -r * 0.85)
      ear.closePath()
    }
  } else {
    for (const side of [-1, 1]) {
      part().ellipse(side * r * 0.42, -r * 1.15, r * 0.24, r * 0.7, side * 0.12, 0, Math.PI * 2)
    }
  }
  if (whole) {
    part().ellipse(0, r * 1.05, r * 0.72, r * 0.55, 0, 0, Math.PI * 2)
    if (who === 'cat') part().ellipse(r * 0.92, r * 0.95, r * 0.18, r * 0.55, 0.7, 0, Math.PI * 2)
    else circle(part(), r * 0.72, r * 1.2, r * 0.24)
  }
  circle(part(), 0, 0, r)
  return parts
}

const BASE: Record<Look, keyof Colors> = {
  white: 'art-white',
  black: 'art-black',
  brown: 'art-brown',
  stripes: 'art-white',
  calico: 'art-white',
  plain: 'art-hill-far',
  unknown: 'art-grain-2',
}

export interface CharacterShape {
  /** null は、誰かの形を出さない丸(見た目だけの見本) */
  who: Who | null
  look: Look
  x: number
  y: number
  r: number
  clipBottom?: number
  squashX: number
  squashY: number
}

export function paintCharacter(ctx: CanvasRenderingContext2D, c: CharacterShape, colors: Colors) {
  const { r, who, look } = c
  ctx.save()
  if (c.clipBottom !== undefined) {
    ctx.beginPath()
    ctx.rect(c.x - r * 4, c.y - r * 4, r * 8, c.clipBottom - c.y + r * 4)
    ctx.clip()
  }
  // 足もとを中心に押しつぶす
  ctx.translate(c.x, c.y + r)
  ctx.scale(c.squashX, c.squashY)
  ctx.translate(0, -r)
  ctx.lineWidth = Math.max(2, r / 14)
  for (const part of silhouette(who, r, c.clipBottom === undefined)) {
    ctx.strokeStyle = colors['art-line']
    ctx.stroke(part)
    ctx.fillStyle = colors[BASE[look]]
    ctx.fill(part)
    ctx.save()
    ctx.clip(part)
    if (look === 'stripes') {
      ctx.fillStyle = colors['art-stripe']
      for (let y = -r * 2; y < r * 2; y += r * 0.42) ctx.fillRect(-r * 2, y, r * 4, r * 0.17)
    } else if (look === 'calico') {
      ctx.fillStyle = colors['art-orange']
      ctx.beginPath()
      ctx.arc(-r * 0.7, -r * 0.7, r * 0.65, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = colors['art-black']
      ctx.beginPath()
      ctx.arc(r * 0.75, -r * 0.55, r * 0.55, 0, Math.PI * 2)
      ctx.arc(r * 0.2, r * 1.3, r * 0.45, 0, Math.PI * 2)
      ctx.fill()
    } else if (look === 'unknown') {
      mottle(ctx, { x: -r * 1.2, y: -r * 1.4, w: r * 2.4, h: r * 3 }, colors, 11)
    }
    ctx.restore()
  }
  if (who === null) {
    ctx.restore()
    return
  }
  // 顔
  ctx.fillStyle = look === 'black' || look === 'plain' ? colors['art-white'] : colors['art-eye']
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.ellipse(side * r * 0.36, -r * 0.08, r * 0.11, r * 0.15, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  if (who !== 'ghost') {
    ctx.fillStyle = colors['art-pink']
    ctx.beginPath()
    ctx.ellipse(0, r * 0.24, r * 0.1, r * 0.07, 0, 0, Math.PI * 2)
    ctx.fill()
  } else {
    ctx.beginPath()
    ctx.ellipse(0, r * 0.34, r * 0.14, r * 0.18, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

export function paintSpot(ctx: CanvasRenderingContext2D, rect: Rect, place: Place, colors: Colors) {
  const { x, y, w, h } = rect
  const middle = x + w / 2
  const bottom = y + h - 4
  ctx.save()
  if (place === 'grass') {
    const random = seeded(Math.round(x * 7 + y))
    for (let i = 0; i < 34; i++) {
      const bx = x + 28 + (i / 33) * (w - 56) + random() * 8 - 4
      const tall = 30 + random() * 20
      ctx.fillStyle = i % 2 ? colors['art-grass'] : colors['art-grass-2']
      ctx.beginPath()
      ctx.moveTo(bx - 12, bottom)
      ctx.quadraticCurveTo(bx - 4, bottom - tall * 0.7, bx + random() * 14 - 7, bottom - tall)
      ctx.quadraticCurveTo(bx + 5, bottom - tall * 0.6, bx + 12, bottom)
      ctx.fill()
    }
  } else if (place === 'box') {
    ctx.fillStyle = colors['art-box']
    ctx.strokeStyle = colors['art-trunk']
    ctx.lineWidth = 3
    const box = { x: middle - 52, y: bottom - 36, w: 104, h: 36 }
    roundRect(ctx, box, 4)
    ctx.fill()
    ctx.stroke()
    for (const side of [-1, 1]) {
      ctx.beginPath()
      ctx.moveTo(middle + side * 52, box.y)
      ctx.lineTo(middle + side * 74, box.y - 12)
      ctx.lineTo(middle + side * 26, box.y - 2)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
  } else {
    // 木の幹のかげから、半分だけ顔が出る
    ctx.fillStyle = colors['art-trunk']
    ctx.fillRect(middle + 6, y + 12, 44, bottom - y - 12)
    ctx.beginPath()
    ctx.moveTo(middle - 8, bottom)
    ctx.quadraticCurveTo(middle + 6, bottom - 4, middle + 6, bottom - 16)
    ctx.lineTo(middle + 50, bottom - 16)
    ctx.quadraticCurveTo(middle + 50, bottom - 4, middle + 64, bottom)
    ctx.fill()
    ctx.fillStyle = colors['art-leaf']
    ctx.beginPath()
    for (const [dx, dy, r] of [[2, 16, 15], [18, 10, 19], [40, 10, 19], [56, 17, 14]]) {
      ctx.moveTo(middle + dx + r, y + dy)
      ctx.arc(middle + dx, y + dy, r, 0, Math.PI * 2)
    }
    ctx.fill()
  }
  ctx.restore()
}
