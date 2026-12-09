import { For, createEffect, createMemo, onCleanup, onMount } from 'solid-js'
import { SHELF, reading, shelfItem, type ItemId } from '../kit/kakurenbo'
import { readColors } from '../view/colors'
import { HEIGHT, WIDTH, type Rect } from '../view/layout'
import { paintScene } from '../view/paint'
import { buildScene, describeScene, type Region } from '../view/scene'
import { remaining } from '../play/game'
import { REDUCED_MOTION, useMedia } from './media'
import type { Player } from './player'
import type { AppStore } from './store'

/** 絵の中の配置を決める種(編集中は固定) */
const EDIT_SEED = 1

export const now = () => performance.now() / 1000

export const place = (r: Rect) => ({
  left: `${(r.x / WIDTH) * 100}%`,
  top: `${(r.y / HEIGHT) * 100}%`,
  width: `${(r.w / WIDTH) * 100}%`,
  height: `${(r.h / HEIGHT) * 100}%`,
})

/** 長押しとみなす時間と、なでたとみなす距離 */
const HOLD_MS = 600
const STROKE_PX = 60

/** 遊んでいる間の隠れ場所: さわる・ながくおす・なでる */
function SpotButton(props: { player: Player; spot: number; rect: Rect }) {
  let timer: number | undefined
  let last: { x: number; y: number } | null = null
  let travelled = 0
  const stop = () => {
    clearTimeout(timer)
    last = null
  }
  const press = () => {
    clearTimeout(timer)
    timer = window.setTimeout(() => props.player.act(props.spot, 'hold'), HOLD_MS)
  }
  onCleanup(stop)
  return (
    <button
      type="button"
      class="hit spot"
      style={place(props.rect)}
      data-spot={props.spot}
      aria-label={`かくれ場所 ${props.spot + 1}`}
      onClick={() => props.player.act(props.spot, 'tap')}
      onPointerDown={(e) => {
        last = { x: e.clientX, y: e.clientY }
        travelled = 0
        press()
      }}
      onPointerMove={(e) => {
        if (!last) return
        travelled += Math.hypot(e.clientX - last.x, e.clientY - last.y)
        last = { x: e.clientX, y: e.clientY }
        if (travelled > 20) clearTimeout(timer)
        if (travelled >= STROKE_PX) {
          travelled = 0
          props.player.act(props.spot, 'stroke')
        }
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => e.key === 'Enter' && !e.repeat && press()}
      onKeyUp={() => clearTimeout(timer)}
      onContextMenu={(e) => e.preventDefault()}
    />
  )
}

export function Preview(props: { app: AppStore; player: Player }) {
  let canvas!: HTMLCanvasElement
  const reduced = useMedia(REDUCED_MOTION)
  const clearing: Partial<Record<ItemId, number>> = {}
  let selectedAt = 0
  createEffect(() => {
    if (props.app.selected()) selectedAt = now()
  })
  let wasUndefined: Partial<Record<ItemId, boolean>> | null = null

  // 未定でなくなった所は、もやが晴れる
  createEffect(() => {
    const doc = props.app.doc()
    const next = Object.fromEntries(SHELF.map((s) => [s.id, reading(doc, s.id).state === 'undefined']))
    for (const s of SHELF) if (wasUndefined?.[s.id] && !next[s.id]) clearing[s.id] = now()
    wasUndefined = next
  })

  // 押せる所。中身が同じなら作り直さない(押している途中のボタンを消さないため)
  const regions = createMemo<Region[]>(
    () => {
      const game = props.player.game()
      return buildScene(props.app.doc(), { time: game?.startedAt ?? 0, seed: EDIT_SEED, game }).regions
    },
    [],
    { equals: (a, b) => JSON.stringify(a) === JSON.stringify(b) },
  )

  onMount(() => {
    const ctx = canvas.getContext('2d')!
    const colors = readColors()
    const font = getComputedStyle(document.body).fontFamily
    let frame = 0
    const draw = () => {
      props.player.tick(now())
      const width = Math.round(canvas.clientWidth * devicePixelRatio)
      const height = Math.round((width * HEIGHT) / WIDTH)
      if (width > 0) {
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width
          canvas.height = height
        }
        ctx.setTransform(width / WIDTH, 0, 0, height / HEIGHT, 0, 0)
        const scene = buildScene(props.app.doc(), {
          time: now(),
          seed: EDIT_SEED,
          reducedMotion: reduced(),
          selected: props.app.selected(),
          selectedAt,
          clearing,
          game: props.player.game(),
        })
        paintScene(ctx, scene.draws, colors, font)
      }
      frame = requestAnimationFrame(draw)
    }
    draw()
    onCleanup(() => cancelAnimationFrame(frame))
  })

  return (
    <div class="stage">
      <canvas ref={canvas} aria-hidden="true" />
      <For each={regions()}>
        {(region) =>
          region.spot === undefined ? (
            <button
              type="button"
              class="hit"
              style={place(region.rect)}
              data-item={region.item}
              aria-label={`${shelfItem(region.item).label}を きめる`}
              onClick={() => props.app.setSelected(region.item)}
            />
          ) : (
            <SpotButton player={props.player} spot={region.spot} rect={region.rect} />
          )
        }
      </For>
      <p class="sr-only" data-testid="scene-text">
        {describeScene(props.app.doc())}
      </p>
      <p class="sr-only" aria-live="polite" data-testid="play-state">
        {props.player.game() ? `のこり ${remaining(props.player.game()!)}` : ''}
      </p>
    </div>
  )
}
