// プレビューは1枚の景色。横800×縦600の論理座標(docs/prototype.md 4.3)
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

/** 隠れ場所6か所(決め打ち)。奥に4つ、手前の左右に2つ */
export const SPOTS: Rect[] = [
  rect(11, 252, 188, 96),
  rect(206, 252, 188, 96),
  rect(406, 252, 188, 96),
  rect(601, 252, 188, 96),
  rect(10, 446, 200, 96),
  rect(590, 446, 200, 96),
]
/** どこに の札を出す隠れ場所 */
export const LABEL_SPOT = SPOTS[1]

/** 手前の真ん中にいる主役 */
export const HERO = { x: 400, y: 430, r: 58 }
export const HERO_RECT = rect(300, 350, 200, 204)
/** 主役の左右の札 */
export const MOTION_RECT = rect(146, 350, 152, 92)
export const LOOK_RECT = rect(502, 350, 152, 92)
/** なまえの名札 */
export const NAME_RECT = rect(310, 546, 180, 48)
/** どうすると の手 */
export const HAND_RECT = rect(466, 448, 84, 96)
/** 左上の のこり と、右上の時計 */
export const COUNT_RECT = rect(14, 14, 208, 100)
export const TIME_RECT = rect(636, 12, 152, 140)

/** 終わりの画面と、その中央 */
export const END_PANEL: Rect = rect(140, 130, 520, 340)
export const END_CENTER: Rect = rect(250, 220, 300, 160)

/** その項目の物が現れる場所。選んだときの枠と、晴れる動きに使う */
export const PLACES: Record<ItemId, Rect[]> = {
  who: [HERO_RECT],
  where: SPOTS,
  count: [{ ...COUNT_RECT, h: 62 }],
  name: [NAME_RECT],
  look: [HERO_RECT],
  motion: [HERO_RECT],
  feel: [HERO_RECT],
  time: [TIME_RECT],
  how: [HAND_RECT],
  then: [HERO_RECT],
  end: [END_CENTER],
}

export const center = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 })
