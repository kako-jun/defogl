// プレビューの配置。横800×縦600の論理座標(docs/prototype.md 4.3)
// 押せる所は、縦向きのスマホ(約0.49倍)でも44px以上になる大きさ(92以上)にする

import type { ItemId } from '../kit/kakurenbo'

export const WIDTH = 800
export const HEIGHT = 600

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

const rect = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h })

/** 項目ごとの場所。重ならない */
export const ITEM_RECTS: Record<ItemId, Rect> = {
  count: rect(8, 8, 256, 96),
  name: rect(272, 8, 256, 96),
  time: rect(536, 8, 256, 96),
  motion: rect(4, 112, 194, 184),
  who: rect(202, 108, 196, 192),
  look: rect(402, 112, 194, 184),
  feel: rect(600, 112, 196, 184),
  where: rect(8, 306, 784, 188),
  how: rect(8, 500, 256, 94),
  then: rect(272, 500, 256, 94),
  end: rect(536, 500, 256, 94),
}

/** 隠れ場所6か所(決め打ち) */
export const SPOTS: Rect[] = [
  rect(36, 306, 200, 94),
  rect(300, 306, 200, 94),
  rect(564, 306, 200, 94),
  rect(60, 400, 200, 94),
  rect(300, 400, 200, 94),
  rect(540, 400, 200, 94),
]

/** 終わりの画面と、その中央 */
export const END_PANEL: Rect = rect(140, 130, 520, 340)
export const END_CENTER: Rect = rect(250, 220, 300, 160)

export const center = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 })
