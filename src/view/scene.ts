// 文書＋棚 → 描く物の一覧。純粋な関数(時刻と乱数の種は引数で受け取る)。docs/prototype.md 3章

import { SHELF, SPOT_COUNT, reading, shelfItem, type FogKind, type ItemId, type Reading } from '../kit/kakurenbo'
import type { Doc } from '../lang/types'
import { remaining, rulesOf, type Friend, type Game } from '../play/game'
import { END_CENTER, END_PANEL, ITEM_RECTS, SPOTS, center, type Rect } from './layout'
import { seeded, shuffled } from './random'

export type Who = 'cat' | 'rabbit' | 'ghost'
/** plain=模様を描かない、unknown=灰色の粒で覆う */
export type Look = 'white' | 'black' | 'brown' | 'stripes' | 'calico' | 'plain' | 'unknown'
export type Place = 'grass' | 'box' | 'tree'

/** front=隠れ場所の手前、over=終わりの画面(いちばん上) */
export type Draw = { front?: boolean; over?: boolean } & Shape

type Shape =
  | { type: 'bubble'; item: 'then'; x: number; y: number; text: string }
  | { type: 'glow'; item: 'then'; x: number; y: number; r: number }
  | { type: 'hanamaru'; item: 'end'; rect: Rect }
  | { type: 'spot'; item: 'where'; rect: Rect; place: Place }
  | {
      type: 'character'
      item: 'who'
      who: Who
      look: Look
      x: number
      y: number
      r: number
      /** この y より下は隠れ場所に隠れて見えない */
      clipBottom?: number
      squashX: number
      squashY: number
    }
  | { type: 'fog'; item: ItemId; rect: Rect; kind: FogKind; alpha: number; phase: number; tint?: Look; clearing?: true }
  | { type: 'shadows'; item: 'count'; blobs: { x: number; y: number; r: number; alpha: number }[] }
  | { type: 'frame'; item: ItemId; rect: Rect }
  | { type: 'dashed'; item: ItemId; rect: Rect }
  | { type: 'stripes'; item: ItemId; rect: Rect }
  | { type: 'label'; item: ItemId; rect: Rect; text: string; place: 'top' | 'middle' | 'bottom' }
  | { type: 'tag'; item: ItemId; x: number; y: number; w: number; text: string }
  | { type: 'text'; item: ItemId; rect: Rect; text: string; size: number }
  | { type: 'swatch'; item: 'look'; rect: Rect; look: Look; who: Who | null }
  | { type: 'plane'; item: 'motion'; rect: Rect; x: number; y: number }
  | { type: 'ball'; item: 'feel'; rect: Rect; squashX: number; squashY: number }
  | { type: 'clock'; item: 'time'; rect: Rect }
  | { type: 'highlight'; item: ItemId; rect: Rect }

/** 押せる所 */
export interface Region {
  item: ItemId
  rect: Rect
  /** 遊んでいる間の隠れ場所 */
  spot?: number
}

export interface Scene {
  draws: Draw[]
  regions: Region[]
}

export interface SceneOptions {
  /** 秒 */
  time: number
  seed: number
  /** もやの揺らぎ・晴れる動きを止める */
  reducedMotion?: boolean
  /** いま選んでいる項目 */
  selected?: ItemId | null
  /** 晴れ始めた時刻(秒) */
  clearing?: Partial<Record<ItemId, number>>
  /** 遊んでいるとき */
  game?: Game | null
}

export const CLEAR_SECONDS = 0.6
/** もやが一巡する秒数 */
const FOG_SECONDS = 6

const WHO: Record<string, Who> = { ねこ: 'cat', うさぎ: 'rabbit', おばけ: 'ghost' }
const PLACE: Record<string, Place> = { 草むら: 'grass', はこ: 'box', 木のかげ: 'tree' }
const LOOK: Record<string, Look> = {
  しろ: 'white',
  くろ: 'black',
  ちゃいろ: 'brown',
  しましま: 'stripes',
  みけ: 'calico',
}

export const lookOf = (r: Reading): Look =>
  r.state === 'undefined' ? 'unknown' : r.state === 'value' && r.choice ? LOOK[r.choice] : 'plain'

export const whoOf = (r: Reading): Who | null => (r.state === 'value' && r.choice ? WHO[r.choice] : null)

/** 動き(2軸)の揺れ。x=速さ、y=うろうろ */
export function wander(at: number[] | undefined, time: number, phase: number): { dx: number; dy: number } {
  if (!at) return { dx: 0, dy: 0 }
  const [speed, roam] = at
  const w = time * Math.PI * 2 * (0.15 + speed * 1.35) + phase
  return { dx: Math.sin(w) * (2 + roam * 34), dy: -Math.abs(Math.sin(w * 1.7)) * (3 + roam * 9) }
}

/** さわりごこちに応じた、へこみと揺れの戻り。since=押されてからの秒 */
export function squash(softness: number | undefined, since: number): { squashX: number; squashY: number } {
  if (softness === undefined || since < 0 || since > 2) return { squashX: 1, squashY: 1 }
  const depth = 0.06 + softness * 0.34
  const decay = Math.exp(-since * (7 - softness * 5))
  const wave = Math.cos(since * Math.PI * 2 * (5 - softness * 3)) * depth * decay
  return { squashX: 1 + wave * 0.7, squashY: 1 - wave }
}

/** 誰かを1体描く。じぶんのことばは名札、未定はもや、なし・おまかせは描かない */
export function characterDraws(
  who: Reading,
  look: Look,
  at: { x: number; y: number; r: number; clipBottom?: number; squashX?: number; squashY?: number },
  fogPhase: number,
): Draw[] {
  const { x, y, r } = at
  const known = whoOf(who)
  if (known) {
    return [{ type: 'character', item: 'who', who: known, look, squashX: 1, squashY: 1, ...at }]
  }
  if (who.state === 'value') return [{ type: 'tag', item: 'who', x, y, w: r * 4, text: who.text }]
  if (who.state === 'undefined') {
    // どの候補でも同じ四角。耳や尻尾の形は出さない
    const rect = { x: x - r * 1.4, y: y - r * 1.4, w: r * 2.8, h: r * 2.8 }
    const tint = look === 'unknown' || look === 'plain' ? undefined : look
    return [{ type: 'fog', item: 'who', rect, kind: 'thing', alpha: 1, phase: fogPhase, tint }]
  }
  return []
}

export function buildScene(doc: Doc, options: SceneOptions): Scene {
  const time = options.time
  const still = options.reducedMotion === true
  const fogPhase = still ? 0 : (time / FOG_SECONDS) % 1
  const draws: Draw[] = []
  const regions: Region[] = []
  const read = Object.fromEntries(SHELF.map((s) => [s.id, reading(doc, s.id)])) as Record<ItemId, Reading>
  const { who, where, count, look, motion } = read
  const lookId = lookOf(look)
  const motionAt = motion.state === 'value' ? motion.at : undefined
  const game = options.game ?? null

  // 隠れ場所
  if (where.state === 'value') {
    for (const rect of SPOTS) {
      if (where.choice) draws.push({ type: 'spot', item: 'where', rect, place: PLACE[where.choice] })
      else draws.push({ type: 'tag', item: 'where', x: center(rect).x, y: rect.y + rect.h - 24, w: 170, text: where.text })
    }
  }

  if (game) draws.push(...friendDraws(doc, game, time, fogPhase))

  // 隠れ場所にいる子たち。どの場所かは種で決まる
  const n = !game && count.state === 'value' ? (count.count ?? 0) : 0
  const places = shuffled([...Array(SPOT_COUNT).keys()], seeded(options.seed)).slice(0, n)
  places.forEach((spot, i) => {
    const r = SPOTS[spot]
    const move = wander(motionAt, time, i * 1.9)
    const at = { x: center(r).x + move.dx, y: r.y + 44 + move.dy, r: 27, clipBottom: r.y + r.h - 6 }
    draws.push(...characterDraws(who, lookId, at, fogPhase))
  })

  // 数が未定: 数えられないように、出たり消えたりする影の群れ
  if (count.state === 'undefined') {
    const random = seeded(options.seed + 7)
    const t = still ? 0 : time
    const blobs = Array.from({ length: 16 }, () => {
      const r = SPOTS[Math.floor(random() * SPOTS.length)]
      const x = r.x + 30 + random() * (r.w - 60)
      const y = r.y + 18 + random() * 36
      const size = 16 + random() * 14
      const alpha = Math.max(0, Math.sin(t * (0.5 + random() * 0.7) + random() * Math.PI * 2)) * 0.4 + 0.06
      return { x, y, r: size, alpha }
    })
    draws.push({ type: 'shadows', item: 'count', blobs })
  }

  // 主役(上の段)
  {
    const r = ITEM_RECTS.who
    const move = wander(motionAt, time, 0)
    // 未定のもやは、下の項目ごとの描き方で決まった四角に出す
    if (!game && who.state !== 'undefined') {
      const at = { x: center(r).x + move.dx, y: center(r).y + 8 + move.dy, r: 48 }
      draws.push(...characterDraws(who, lookId, at, fogPhase))
    }
  }

  if (game?.result === 'playing') SPOTS.forEach((rect, spot) => regions.push({ item: 'where', rect, spot }))

  for (const s of SHELF) {
    const value = read[s.id]
    const rect = ITEM_RECTS[s.id]
    if (value.state === 'null') continue
    if (game) {
      // 終わりの決まりは、終わりの画面で出す。決めて確かめた物は、上の段の表示だけ残す
      if (s.id === 'end') continue
      const hud = s.id === 'count' || s.id === 'name' || s.id === 'time'
      if (!hud && value.state !== 'undefined' && !(value.state === 'value' && value.provisional)) continue
    }
    regions.push({ item: s.id, rect })

    if (value.state === 'undefined') {
      const tint = s.id === 'who' && lookId !== 'unknown' && lookId !== 'plain' ? lookId : undefined
      draws.push({ type: 'fog', item: s.id, rect, kind: s.kind, alpha: 1, phase: fogPhase, tint })
      draws.push({ type: 'dashed', item: s.id, rect })
      const place = s.id === 'where' ? 'middle' : 'bottom'
      draws.push({ type: 'label', item: s.id, rect, text: `${s.label}？`, place })
      if (value.memo === '分からない') draws.push({ type: 'label', item: s.id, rect, text: 'わからない', place: 'top' })
      if (s.id === 'count') draws.push({ type: 'text', item: s.id, rect: { ...rect, h: 64 }, text: 'のこり ？', size: 34 })
      continue
    }

    if (value.state === 'delegate') {
      draws.push({ type: 'label', item: s.id, rect, text: `${s.label}: おまかせ`, place: 'middle' })
    } else if (game && s.id === 'count') {
      draws.push({ type: 'frame', item: 'count', rect })
      draws.push({ type: 'text', item: 'count', rect, text: `のこり ${value.count ? remaining(game) : '？'}`, size: 36 })
    } else if (game && s.id === 'time' && value.choice) {
      const limit = rulesOf(doc).limit!
      const left = Math.max(0, Math.ceil(limit - ((game.endedAt ?? time) - game.startedAt)))
      draws.push({ type: 'frame', item: 'time', rect })
      draws.push({ type: 'text', item: 'time', rect, text: `あと ${left}びょう`, size: 34 })
    } else {
      draws.push(...valueDraws(s.id, value, rect, lookId, time))
    }

    if (value.provisional) {
      draws.push({ type: 'stripes', item: s.id, rect })
      draws.push({ type: 'dashed', item: s.id, rect })
      draws.push({ type: 'label', item: s.id, rect, text: 'かり', place: 'top' })
    }
  }

  // 晴れる動き
  if (!still) {
    for (const [id, since] of Object.entries(options.clearing ?? {}) as [ItemId, number][]) {
      const alpha = 1 - (time - since) / CLEAR_SECONDS
      if (alpha <= 0 || alpha > 1 || read[id].state === 'undefined') continue
      draws.push({
        type: 'fog', item: id, rect: ITEM_RECTS[id], kind: shelfItem(id).kind, alpha, phase: fogPhase, clearing: true,
      })
    }
  }

  if (game && game.result !== 'playing') {
    const end = endDraws(doc, game, fogPhase)
    draws.push(...end.draws)
    regions.push(...end.regions)
  }

  if (options.selected && !(game && options.selected === 'end')) {
    draws.push({ type: 'highlight', item: options.selected, rect: ITEM_RECTS[options.selected] })
  }
  return { draws, regions }

  function valueDraws(
    id: ItemId,
    value: Extract<Reading, { state: 'value' }>,
    rect: Rect,
    lookId: Look,
    time: number,
  ): Draw[] {
    const tag: Draw = { type: 'tag', item: id, x: center(rect).x, y: center(rect).y, w: rect.w - 24, text: value.text }
    const frame: Draw = { type: 'frame', item: id, rect }
    const line = (text: string, size: number, top = 0, h = rect.h): Draw => ({
      type: 'text', item: id, rect: { x: rect.x, y: rect.y + top, w: rect.w, h }, text, size,
    })
    switch (id) {
      // 誰がと どこに は、上で主役と隠れ場所として描いた
      case 'who':
      case 'where':
        return []
      case 'count':
        return value.count ? [frame, line(`のこり ${value.count}`, 36)] : [tag]
      case 'name':
        return [frame, line('なまえ', 20, 8, 30), line(value.text, 34, 36, 54)]
      case 'look':
        return value.choice
          ? [{ type: 'swatch', item: 'look', rect, look: lookId, who: whoOf(who) }, line(value.text, 28, 130, 48)]
          : [tag]
      case 'time':
        return value.choice
          ? [frame, { type: 'clock', item: 'time', rect: { x: rect.x + 22, y: rect.y + 22, w: 52, h: 52 } }, {
              type: 'text', item: 'time', rect: { x: rect.x + 80, y: rect.y, w: rect.w - 88, h: rect.h }, text: value.text, size: 30,
            }]
          : [tag]
      case 'motion':
        return value.at
          ? [{ type: 'plane', item: 'motion', rect, x: value.at[0], y: value.at[1] }, line('動き', 24, 136, 44)]
          : [tag]
      case 'feel': {
        if (!value.at) return [tag]
        // 3秒ごとに押して、やわらかさを見せる
        const wobble = squash(value.at[0], time % 3)
        return [{ type: 'ball', item: 'feel', rect, ...wobble }, line('さわりごこち', 24, 136, 44)]
      }
      default:
        return value.choice
          ? [frame, line(shelfItem(id).label, 20, 10, 30), line(value.text, value.text.length > 9 ? 18 : 28, 40, 48)]
          : [tag]
    }
  }
}

const CRY: Record<Who, string> = { cat: 'にゃあ', rabbit: 'ぴょん', ghost: 'ばあ' }

/** にげて移る秒数 */
const FLEE_SECONDS = 0.5

/** 遊んでいる間の子たち */
function friendDraws(doc: Doc, game: Game, time: number, fogPhase: number): Draw[] {
  const who = reading(doc, 'who')
  const motion = reading(doc, 'motion')
  const feel = reading(doc, 'feel')
  const then = reading(doc, 'then')
  const motionAt = motion.state === 'value' ? motion.at : undefined
  const softness = feel.state === 'value' ? feel.at?.[0] : undefined
  const look = lookOf(reading(doc, 'look'))
  const rules = rulesOf(doc)
  const known = whoOf(who)
  const out: Draw[] = []
  const draw = (at: Parameters<typeof characterDraws>[2], front: boolean) =>
    out.push(...characterDraws(who, look, at, fogPhase).map((d) => ({ ...d, front })))
  const wobble = (f: Friend) => squash(softness, f.touchedAt === null ? -1 : time - f.touchedAt)

  for (const f of game.friends) {
    const spot = SPOTS[f.spot]
    const x = center(spot).x
    if (f.foundAt !== null) {
      // 見つかった子。「その場で ひかる」は顔を出して光り、ほかは全身で出てくる
      const glow = rules.then === 'glow'
      const y = spot.y + (glow ? 36 : 44)
      if (glow) out.push({ type: 'glow', item: 'then', x, y, r: 44, front: true })
      draw({ x, y, r: 27, clipBottom: glow ? spot.y + spot.h - 24 : undefined, ...wobble(f) }, true)
      if (rules.then === 'cry') {
        const text = known ? CRY[known] : who.state === 'value' ? who.text : ''
        if (text) out.push({ type: 'bubble', item: 'then', x: x + 80, y: spot.y + 18, text, front: true })
      } else if (rules.then === null && then.state === 'value') {
        out.push({ type: 'bubble', item: 'then', x: x + 80, y: spot.y + 18, text: then.text, front: true })
      }
    } else if (f.fled && time - f.fled.at < FLEE_SECONDS) {
      const p = Math.max(0, (time - f.fled.at) / FLEE_SECONDS)
      const from = SPOTS[f.fled.from]
      draw(
        {
          x: center(from).x + (x - center(from).x) * p,
          y: from.y + 40 + (spot.y - from.y) * p - Math.sin(p * Math.PI) * 30,
          r: 27,
          clipBottom: Math.max(from.y, spot.y) + spot.h,
          ...wobble(f),
        },
        true,
      )
    } else if (motionAt) {
      // 隠れたまま、決めた動きで顔をのぞかせる。動きが未定なら、隠れたまま動かない
      const [speed, roam] = motionAt
      const phase = f.id * 1.9
      const move = wander(motionAt, time, phase)
      const peek = Math.abs(Math.sin(time * Math.PI * (0.15 + speed * 1.35) + phase)) * (10 + roam * 22)
      draw({ x: x + move.dx, y: spot.y + 74 - peek, r: 27, clipBottom: spot.y + spot.h - 6, ...wobble(f) }, false)
    }
  }
  return out
}

/** 終わりの画面 */
function endDraws(doc: Doc, game: Game, fogPhase: number): { draws: Draw[]; regions: Region[] } {
  const end = reading(doc, 'end')
  const rules = rulesOf(doc)
  const panel: Draw = { type: 'frame', item: 'end', rect: END_PANEL, over: true }
  const line = (text: string, y: number, size: number): Draw => ({
    type: 'text', item: 'end', rect: { x: END_PANEL.x, y, w: END_PANEL.w, h: 60 }, text, size, over: true,
  })
  if (game.result === 'timeup') return { draws: [panel, line('じかんぎれ', 270, 56)], regions: [] }
  const found = line('ぜんぶ 見つけた', END_PANEL.y + 16, 38)
  if (end.state === 'null') return { draws: [], regions: [] }
  if (end.state === 'undefined') {
    const rect = END_CENTER
    const draws: Draw[] = [
      panel,
      found,
      { type: 'fog', item: 'end', rect, kind: 'rule', alpha: 1, phase: fogPhase, over: true },
      { type: 'dashed', item: 'end', rect, over: true },
      { type: 'label', item: 'end', rect, text: `${shelfItem('end').label}？`, place: 'bottom', over: true },
    ]
    if (end.memo === '分からない') draws.push({ type: 'label', item: 'end', rect, text: 'わからない', place: 'top', over: true })
    return { draws, regions: [{ item: 'end', rect }] }
  }
  const draws: Draw[] = [panel, found]
  if (rules.end === 'stop') {
    draws.push({ type: 'hanamaru', item: 'end', rect: END_CENTER, over: true }, line('おしまい', 400, 40))
  } else if (rules.end === 'again') draws.push(line('もういちど かくれるよ', 270, 40))
  else if (rules.end === 'more') draws.push(line('つぎは 1ぴき ふえるよ', 270, 40))
  else if (end.state === 'delegate') draws.push(line('ぜんぶ見つけたら: おまかせ', 270, 30))
  else draws.push({ type: 'tag', item: 'end', x: 400, y: 300, w: 400, text: end.text, over: true })
  if (end.state === 'value' && end.provisional) {
    draws.push({ type: 'stripes', item: 'end', rect: END_PANEL, over: true })
    draws.push({ type: 'dashed', item: 'end', rect: END_PANEL, over: true })
    draws.push({ type: 'label', item: 'end', rect: END_PANEL, text: 'かり', place: 'top', over: true })
  }
  return { draws, regions: [] }
}

/** 画面読み上げ向けの、プレビューの状態の文章 */
export function describeScene(doc: Doc): string {
  const word = (id: ItemId): string => {
    const r = reading(doc, id)
    if (r.state === 'undefined') return 'まだ きめていない'
    if (r.state === 'null') return 'なし'
    if (r.state === 'delegate') return 'おまかせ'
    const known = r.at ? 'きめた' : r.text
    return r.provisional ? `${known}（かり）` : known
  }
  const who = reading(doc, 'who')
  const count = reading(doc, 'count')
  const head =
    who.state === 'value' && count.state === 'value' && count.count
      ? `${who.text} ${count.count}びき${who.provisional || count.provisional ? '（かり）' : ''}。`
      : `誰がは ${word('who')}。何びきは ${word('count')}。`
  const rest = SHELF.filter((s) => s.id !== 'who' && s.id !== 'count')
    .map((s) => `${s.label}は ${word(s.id)}。`)
    .join('')
  return head + rest
}
