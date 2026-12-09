// 文書＋棚 → 描く物の一覧。純粋な関数(時刻と乱数の種は引数で受け取る)。docs/prototype.md 3章
// プレビューは1枚の景色で、もやは その物が現れる場所にかかる

import { SHELF, SPOT_COUNT, reading, shelfItem, type ItemId, type Reading } from '../kit/kakurenbo'
import type { Doc } from '../lang/types'
import { remaining, rulesOf, type Action, type Friend, type Game } from '../play/game'
import {
  COUNT_RECT, DELEGATE_AT, END_CENTER, END_PANEL, HAND_RECT, HERO, HERO_MARK_PRESS, HERO_RECT, HOW_PRESS, LABEL_SPOT,
  LOOK_RECT, MOTION_RECT, NAME_PRESS, NAME_RECT, PLACES, SPOTS, TIME_RECT, center, type Rect,
} from './layout'
import { seeded, shuffled } from './random'

export type Who = 'cat' | 'rabbit' | 'ghost'
/** plain=模様を描かない、unknown=もやの色でまだらに覆う */
export type Look = 'white' | 'black' | 'brown' | 'stripes' | 'calico' | 'plain' | 'unknown'
export type Place = 'grass' | 'box' | 'tree'
/** もやの形: cloud=その物が現れる所の雲、rings=動きの輪 */
export type FogStyle = 'cloud' | 'rings'
/** 破線と縞の形 */
export type Outline = 'ellipse' | 'pill'

/** front=隠れ場所の手前、over=終わりの画面(いちばん上) */
export type Draw = { front?: boolean; over?: boolean } & Shape

type Shape =
  | { type: 'haze'; alpha: number; phase: number; item?: undefined }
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
  | { type: 'fog'; item: ItemId; rect: Rect; style: FogStyle; alpha: number; phase: number; tint?: Look; clearing?: true }
  | { type: 'shadows'; item: 'count'; blobs: { x: number; y: number; r: number; alpha: number }[] }
  | { type: 'dashed'; item: ItemId; rect: Rect; outline: Outline }
  | { type: 'stripes'; item: ItemId; rect: Rect; outline: Outline }
  | { type: 'label'; item: ItemId; x: number; y: number; text: string; small?: true }
  | { type: 'tag'; item: ItemId; x: number; y: number; w: number; text: string }
  | { type: 'text'; item: ItemId; rect: Rect; text: string; size: number }
  | { type: 'hud'; item: 'count' | 'time'; rect: Rect; text: string }
  | { type: 'clock'; item: 'time'; rect: Rect }
  | { type: 'hand'; item: 'how'; x: number; y: number; action: Action; beat: number }
  | { type: 'bubble'; item: 'then'; x: number; y: number; text: string }
  | { type: 'glow'; item: 'then'; x: number; y: number; r: number }
  | { type: 'dash'; item: 'then'; x: number; y: number }
  | { type: 'panel'; item: 'end'; rect: Rect }
  | { type: 'hanamaru'; item: 'end'; rect: Rect }
  | { type: 'highlight'; item: ItemId; rect: Rect; alpha: number; outline: Outline }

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
  /** いま選んでいる項目と、選んだ時刻。枠はしばらく光って消える */
  selected?: ItemId | null
  selectedAt?: number
  /** 晴れ始めた時刻(秒) */
  clearing?: Partial<Record<ItemId, number>>
  /** 遊んでいるとき */
  game?: Game | null
}

export const CLEAR_SECONDS = 0.6
/** 選んだ所が光っている秒数 */
export const HIGHLIGHT_SECONDS = 2
/** もやが一巡する秒数 */
const FOG_SECONDS = 6

/** 景色の中に札を出す順(決めると景色が大きく変わるもの)と、一度に出す数 */
const LABEL_ORDER: ItemId[] = ['who', 'where', 'count', 'look', 'motion']
export const LABEL_LIMIT = 3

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

/** いま景色に札を出す項目。見た目と動きは、誰かがいる所にだけ出せる */
export function labelled(doc: Doc): ItemId[] {
  const who = reading(doc, 'who').state
  return LABEL_ORDER.filter(
    (id) => reading(doc, id).state === 'undefined' && ((id !== 'look' && id !== 'motion') || who === 'value'),
  ).slice(0, LABEL_LIMIT)
}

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
  if (who.state === 'value') return [{ type: 'tag', item: 'who', x, y, w: r * 3.4, text: who.text }]
  if (who.state === 'undefined') {
    // どの候補でも同じ大きさの雲。耳や尻尾の形は出さない
    const rect = { x: x - r * 1.5, y: y - r * 1.4, w: r * 3, h: r * 2.8 }
    const tint = look === 'unknown' || look === 'plain' ? undefined : look
    return [{ type: 'fog', item: 'who', rect, style: 'cloud', alpha: 1, phase: fogPhase, tint }]
  }
  return []
}

const grow = (r: Rect, x: number, y: number): Rect => ({ x: r.x - x, y: r.y - y, w: r.w + x * 2, h: r.h + y * 2 })

export function buildScene(doc: Doc, options: SceneOptions): Scene {
  const time = options.time
  const still = options.reducedMotion === true
  const fogPhase = still ? 0 : (time / FOG_SECONDS) % 1
  const game = options.game ?? null
  const draws: Draw[] = []
  const regions: Region[] = []
  const read = Object.fromEntries(SHELF.map((s) => [s.id, reading(doc, s.id)])) as Record<ItemId, Reading>
  const { who, where, count, look, motion, feel, name, then } = read
  /** おまかせ: 項目名と「おまかせ」の文字札だけ */
  const delegated = (item: ItemId) => {
    const r = read[item]
    return r.state !== 'delegate' ? '' : `${shelfItem(item).label}: おまかせ${r.provisional ? '（かり）' : ''}`
  }
  const labels = game ? [] : labelled(doc)
  const lookId = lookOf(look)
  const motionAt = motion.state === 'value' ? motion.at : undefined
  const unknown = (r: Reading) => r.state === 'undefined' && r.memo === '分からない'

  const cloud = (item: ItemId, rect: Rect, tint?: Look) =>
    draws.push({ type: 'fog', item, rect, style: 'cloud', alpha: 1, phase: fogPhase, tint })
  const label = (item: ItemId, x: number, y: number, text: string) => draws.push({ type: 'label', item, x, y, text })
  /** 札を出す所: 破線と文字の札(もやは呼ぶ側が置く) */
  const ask = (item: ItemId, rect: Rect, x: number, y: number, outline: Outline = 'ellipse', note = -38) => {
    draws.push({ type: 'dashed', item, rect, outline })
    label(item, x, y, `${shelfItem(item).label}？`)
    if (unknown(read[item])) draws.push({ type: 'label', item, x, y: y + note, text: 'わからない', small: true })
  }
  /** AI の仮置き: 縞と破線と「かり」 */
  const provisional = (item: ItemId, rect: Rect, outline: Outline, x: number, y: number) => {
    const r = read[item]
    if (r.state === 'undefined' || !r.provisional) return
    draws.push({ type: 'stripes', item, rect, outline })
    draws.push({ type: 'dashed', item, rect, outline })
    draws.push({ type: 'label', item, x, y, text: 'かり', small: true })
  }

  // 景色全体のうっすらしたもや。決めた分だけ晴れる
  const left = SHELF.filter((s) => read[s.id].state === 'undefined').length / SHELF.length
  if (left > 0) draws.push({ type: 'haze', alpha: left, phase: fogPhase })

  // 隠れ場所
  for (const [i, rect] of SPOTS.entries()) {
    if (where.state === 'value') {
      if (where.choice) draws.push({ type: 'spot', item: 'where', rect, place: PLACE[where.choice] })
      else draws.push({ type: 'tag', item: 'where', x: center(rect).x, y: rect.y + rect.h - 24, w: 170, text: where.text })
      if (where.provisional) draws.push({ type: 'stripes', item: 'where', rect: grow(rect, -14, -4), outline: 'ellipse' })
    } else if (where.state === 'undefined') {
      cloud('where', grow(rect, 20, i < 4 ? 18 : 14))
    }
    if (where.state !== 'null') regions.push({ item: 'where', rect, spot: game ? i : undefined })
  }
  {
    const { x } = center(LABEL_SPOT)
    if (labels.includes('where')) ask('where', grow(LABEL_SPOT, -6, 0), x, LABEL_SPOT.y + LABEL_SPOT.h / 2 + 8)
    if (where.state === 'delegate') label('where', x, center(LABEL_SPOT).y, delegated('where'))
    if (where.state === 'value' && where.provisional) {
      draws.push({ type: 'dashed', item: 'where', rect: grow(LABEL_SPOT, -14, -2), outline: 'ellipse' })
      draws.push({ type: 'label', item: 'where', x, y: LABEL_SPOT.y + LABEL_SPOT.h, text: 'かり', small: true })
    }
  }

  // 隠れ場所にいる子たち。どの場所かは種で決まる
  if (game) draws.push(...friendDraws(doc, game, time, fogPhase))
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
    const blobs = Array.from({ length: 18 }, () => {
      const r = SPOTS[Math.floor(random() * SPOTS.length)]
      const x = r.x + 30 + random() * (r.w - 60)
      const y = r.y + 14 + random() * 40
      const size = 20 + random() * 14
      const alpha = Math.max(0, Math.sin(t * (0.5 + random() * 0.7) + random() * Math.PI * 2)) * 0.5 + 0.06
      return { x, y, r: size, alpha }
    })
    draws.push({ type: 'shadows', item: 'count', blobs })
  }

  // 主役(手前の真ん中)
  if (!game) {
    const move = wander(motionAt, time, 0)
    const x = HERO.x + move.dx
    const y = HERO.y + move.dy
    if (who.state === 'undefined') {
      const tint = lookId === 'unknown' || lookId === 'plain' ? undefined : lookId
      cloud('who', grow(HERO_RECT, 34, 8), tint)
    } else if (who.state === 'value') {
      // 3秒ごとに押して、やわらかさを見せる
      const wobble = squash(feel.state === 'value' ? feel.at?.[0] : undefined, time % 3)
      if (then.state === 'value' && then.choice === 'その場で ひかる') draws.push({ type: 'glow', item: 'then', x, y, r: 78 })
      if (motion.state === 'undefined') {
        draws.push({ type: 'fog', item: 'motion', rect: HERO_RECT, style: 'rings', alpha: 1, phase: fogPhase })
      }
      draws.push(...characterDraws(who, lookId, { x, y, r: HERO.r, ...wobble }, fogPhase))
      if (then.state === 'value') {
        const known = whoOf(who)
        if (then.choice === '鳴いて出てくる') {
          draws.push({ type: 'bubble', item: 'then', x: HERO.x + 86, y: 350, text: known ? CRY[known] : who.text })
        } else if (then.choice === 'にげて べつの場所に かくれる') {
          draws.push({ type: 'dash', item: 'then', x: x - 104, y: y + 40 })
        }
      }
    } else if (who.state === 'delegate') {
      label('who', HERO.x, HERO.y, delegated('who'))
    }
    if (who.state !== 'null') regions.push({ item: 'who', rect: HERO_RECT })
    if (labels.includes('who')) ask('who', grow(HERO_RECT, -4, -4), HERO.x, HERO.y + 78)
    // 主役に現れる仮置き(誰が・見た目・動き・どうなる・さわりごこち)は、まとめて1つの印にする
    // 誰がが未定でも、見た目の仮置きは もやの色に現れるので印を付ける
    const shownOnHero: ItemId[] =
      who.state === 'value' ? ['who', 'look', 'motion', 'then', 'feel'] : who.state === 'undefined' ? ['look'] : []
    const marked = shownOnHero.find((id) => {
      const r = read[id]
      return r.state === 'value' && r.provisional
    })
    if (marked) {
      provisional(marked, grow(HERO_RECT, -12, -8), 'ellipse', HERO.x, HERO_RECT.y + 4)
      if (marked !== 'who') regions.push({ item: marked, rect: HERO_MARK_PRESS })
    }

    // 見た目と動きの札は、主役の左右に出す
    if (labels.includes('look') || labels.includes('motion')) {
      draws.push({
        type: 'dashed', item: labels.includes('look') ? 'look' : 'motion', rect: grow(HERO_RECT, -12, -8), outline: 'ellipse',
      })
    }
    for (const [id, rect] of [['look', LOOK_RECT], ['motion', MOTION_RECT]] as const) {
      if (!labels.includes(id)) continue
      const { x: lx, y: ly } = center(rect)
      label(id, lx, ly, `${shelfItem(id).label}？`)
      if (unknown(read[id])) draws.push({ type: 'label', item: id, x: lx, y: ly + 36, text: 'わからない', small: true })
      regions.push({ item: id, rect })
    }
    if (look.state === 'value' && !look.choice) {
      draws.push({ type: 'tag', item: 'look', ...center(LOOK_RECT), w: 140, text: look.text })
    }

    // どうすると: 手が出る
    const action = rulesOf(doc).how
    if (action) {
      draws.push({ type: 'hand', item: 'how', ...center(HAND_RECT), action, beat: (still ? 0 : time) % 2 })
      provisional('how', HAND_RECT, 'ellipse', HAND_RECT.x + HAND_RECT.w, HAND_RECT.y + 12)
      regions.push({ item: 'how', rect: HOW_PRESS })
    }
    for (const id of ['look', 'motion', 'feel', 'how', 'then'] as const) {
      if (read[id].state !== 'delegate') continue
      const { x: lx, y: ly } = DELEGATE_AT[id]
      label(id, lx, ly, delegated(id))
      regions.push({ item: id, rect: { x: lx - 90, y: ly - 46, w: 180, h: 92 } })
    }
  }

  // のこり の数(左上)
  if (count.state !== 'null') {
    const middle = center(COUNT_RECT)
    regions.push({ item: 'count', rect: COUNT_RECT })
    if (count.state === 'undefined') {
      cloud('count', COUNT_RECT)
      draws.push({ type: 'text', item: 'count', rect: { ...COUNT_RECT, h: 58 }, text: 'のこり ？', size: 34 })
      if (!game) ask('count', COUNT_RECT, middle.x, COUNT_RECT.y + 76, 'pill', 40)
    } else if (count.state === 'delegate') {
      label('count', middle.x, middle.y, delegated('count'))
    } else {
      const text = count.count ? `のこり ${game ? remaining(game) : count.count}` : count.text
      draws.push({ type: 'hud', item: 'count', rect: { ...COUNT_RECT, h: 62 }, text })
      provisional('count', { ...COUNT_RECT, h: 62 }, 'pill', middle.x, COUNT_RECT.y + 80)
    }
  }

  // なまえの名札
  if (name.state === 'value') {
    draws.push({ type: 'tag', item: 'name', ...center(NAME_RECT), w: NAME_RECT.w, text: name.text })
    provisional('name', NAME_RECT, 'pill', NAME_RECT.x - 30, center(NAME_RECT).y)
    regions.push({ item: 'name', rect: NAME_PRESS })
  } else if (name.state === 'delegate') {
    label('name', DELEGATE_AT.name.x, DELEGATE_AT.name.y, delegated('name'))
    regions.push({ item: 'name', rect: NAME_PRESS })
  }

  // 時間せいげんの時計(右上)
  const clock = read.time
  if (clock.state === 'delegate') {
    label('time', DELEGATE_AT.time.x, DELEGATE_AT.time.y, delegated('time'))
    regions.push({ item: 'time', rect: TIME_RECT })
  } else if (clock.state === 'value') {
    const face = { x: TIME_RECT.x + 36, y: TIME_RECT.y + 6, w: 80, h: 80 }
    regions.push({ item: 'time', rect: TIME_RECT })
    let text = clock.text
    if (clock.choice) {
      draws.push({ type: 'clock', item: 'time', rect: face })
      if (game) {
        const limit = rulesOf(doc).limit!
        text = `あと ${Math.max(0, Math.ceil(limit - ((game.endedAt ?? time) - game.startedAt)))}びょう`
      }
    }
    draws.push({ type: 'hud', item: 'time', rect: { x: TIME_RECT.x, y: TIME_RECT.y + 92, w: TIME_RECT.w, h: 46 }, text })
    provisional('time', face, 'ellipse', TIME_RECT.x + 18, TIME_RECT.y + 20)
  }

  if (game && game.result !== 'playing') {
    const end = endDraws(doc, game, fogPhase)
    draws.push(...end.draws)
    // 終わりの画面の下の隠れ場所は押せない
    regions.splice(0, regions.length, ...regions.filter((r) => r.spot === undefined), ...end.regions)
  }

  // 晴れる動き
  if (!still) {
    for (const [id, since] of Object.entries(options.clearing ?? {}) as [ItemId, number][]) {
      const alpha = 1 - (time - since) / CLEAR_SECONDS
      if (alpha <= 0 || alpha > 1 || read[id].state === 'undefined' || id === 'end') continue
      for (const rect of PLACES[id]) {
        draws.push({ type: 'fog', item: id, rect, style: 'cloud', alpha, phase: fogPhase, clearing: true })
      }
    }
  }

  const selected = options.selected
  const lit = options.selectedAt === undefined ? 0 : time - options.selectedAt
  if (selected && !(game && selected === 'end') && lit < HIGHLIGHT_SECONDS) {
    const alpha = still ? 1 : Math.min(1, (HIGHLIGHT_SECONDS - lit) * 2)
    const outline: Outline = selected === 'count' || selected === 'name' || selected === 'time' ? 'pill' : 'ellipse'
    for (const rect of PLACES[selected]) draws.push({ type: 'highlight', item: selected, rect, alpha, outline })
  }
  return { draws, regions }
}

const CRY: Record<Who, string> = { cat: 'にゃあ', rabbit: 'ぴょん', ghost: 'ばあ' }

/** にげて移る秒数 */
const FLEE_SECONDS = 0.5

/** 遊んでいる間の子たち */
function friendDraws(doc: Doc, game: Game, time: number, fogPhase: number): Draw[] {
  const who = reading(doc, 'who')
  const motion = reading(doc, 'motion')
  const feel = reading(doc, 'feel')
  const motionAt = motion.state === 'value' ? motion.at : undefined
  const softness = feel.state === 'value' ? feel.at?.[0] : undefined
  const look = lookOf(reading(doc, 'look'))
  const rules = rulesOf(doc)
  const known = whoOf(who)
  const out: Draw[] = []
  const draw = (at: Parameters<typeof characterDraws>[2], front: boolean) =>
    out.push(...characterDraws(who, look, at, fogPhase).map((d) => ({ ...d, front })))
  const wobble = (f: Friend) => squash(softness, f.touchedAt === null ? -1 : time - f.touchedAt)
  /** その子の見え方に仮置きが混ざっていれば、縞と「かり」を残す */
  const mark = (ids: ItemId[], x: number, y: number, front: boolean) => {
    const item = ids.find((id) => {
      const r = reading(doc, id)
      return r.state === 'value' && r.provisional
    })
    if (!item) return
    out.push({ type: 'stripes', item, rect: { x: x - 32, y: y - 32, w: 64, h: 64 }, outline: 'ellipse', front })
    out.push({ type: 'label', item, x: x - 38, y: y - 28, text: 'かり', small: true, front })
  }

  for (const f of game.friends) {
    const spot = SPOTS[f.spot]
    const x = center(spot).x
    if (f.foundAt !== null) {
      // 見つかった子。「その場で ひかる」は顔を出して光り、ほかは全身で出てくる
      const glow = rules.then === 'glow'
      const y = spot.y + (glow ? 36 : 44)
      if (glow) out.push({ type: 'glow', item: 'then', x, y, r: 44, front: true })
      draw({ x, y, r: 27, clipBottom: glow ? spot.y + spot.h - 24 : undefined, ...wobble(f) }, true)
      mark(['who', 'look', 'then', 'feel'], x, y, true)
      if (rules.then === 'cry') {
        const text = known ? CRY[known] : who.state === 'value' ? who.text : ''
        if (text) out.push({ type: 'bubble', item: 'then', x: x + 80, y: spot.y + 18, text, front: true })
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
      mark(['who', 'look', 'motion'], x + move.dx, spot.y + 74 - peek, false)
    }
  }
  return out
}

/** 終わりの画面 */
function endDraws(doc: Doc, game: Game, fogPhase: number): { draws: Draw[]; regions: Region[] } {
  const end = reading(doc, 'end')
  const rules = rulesOf(doc)
  const panel: Draw = { type: 'panel', item: 'end', rect: END_PANEL, over: true }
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
      { type: 'fog', item: 'end', rect, style: 'cloud', alpha: 1, phase: fogPhase, over: true },
      { type: 'dashed', item: 'end', rect, outline: 'ellipse', over: true },
      { type: 'label', item: 'end', x: center(rect).x, y: center(rect).y + 40, text: `${shelfItem('end').label}？`, over: true },
    ]
    if (end.memo === '分からない') {
      draws.push({ type: 'label', item: 'end', x: center(rect).x, y: center(rect).y, text: 'わからない', small: true, over: true })
    }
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
    draws.push({ type: 'stripes', item: 'end', rect: END_PANEL, outline: 'pill', over: true })
    draws.push({ type: 'dashed', item: 'end', rect: END_PANEL, outline: 'pill', over: true })
    draws.push({ type: 'label', item: 'end', x: END_PANEL.x + END_PANEL.w - 40, y: END_PANEL.y + 22, text: 'かり', small: true, over: true })
  }
  return { draws, regions: [] }
}

/** 画面読み上げ向けの、プレビューの状態の文章 */
export function describeScene(doc: Doc): string {
  const word = (id: ItemId): string => {
    const r = reading(doc, id)
    if (r.state === 'undefined') return 'まだ きめていない'
    if (r.state === 'null') return r.provisional ? 'なし（かり）' : 'なし'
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
