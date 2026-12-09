import { For, createEffect, createMemo, onCleanup, onMount } from 'solid-js'
import { SHELF, reading, shelfItem, type ItemId } from '../kit/kakurenbo'
import { readColors } from '../view/colors'
import { HEIGHT, WIDTH, type Rect } from '../view/layout'
import { paintScene } from '../view/paint'
import { buildScene, describeScene } from '../view/scene'
import { REDUCED_MOTION, useMedia } from './media'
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

export function Preview(props: { app: AppStore }) {
  let canvas!: HTMLCanvasElement
  const reduced = useMedia(REDUCED_MOTION)
  const clearing: Partial<Record<ItemId, number>> = {}
  let wasUndefined: Partial<Record<ItemId, boolean>> | null = null

  // 未定でなくなった所は、もやが晴れる
  createEffect(() => {
    const doc = props.app.doc()
    const next = Object.fromEntries(SHELF.map((s) => [s.id, reading(doc, s.id).state === 'undefined']))
    for (const s of SHELF) if (wasUndefined?.[s.id] && !next[s.id]) clearing[s.id] = now()
    wasUndefined = next
  })

  const regions = createMemo(() => buildScene(props.app.doc(), { time: 0, seed: EDIT_SEED }).regions)

  onMount(() => {
    const ctx = canvas.getContext('2d')!
    const colors = readColors()
    const font = getComputedStyle(document.body).fontFamily
    let frame = 0
    const draw = () => {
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
          clearing,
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
        {(region) => (
          <button
            type="button"
            class="hit"
            style={place(region.rect)}
            data-item={region.item}
            aria-label={`${shelfItem(region.item).label}を きめる`}
            onClick={() => props.app.setSelected(region.item)}
          />
        )}
      </For>
      <p class="sr-only" data-testid="scene-text">
        {describeScene(props.app.doc())}
      </p>
    </div>
  )
}
