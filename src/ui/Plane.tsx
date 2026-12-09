// 平面(2軸のどのあたり)。動かしている間、プレビューがその動きをする

import { For, Show } from 'solid-js'
import { CORNERS, reading, shelfItem } from '../kit/kakurenbo'
import { writeScale } from '../lang/write'
import type { AppStore } from './store'

export function Plane(props: { app: AppStore }) {
  const [across, up] = shelfItem('motion').axes!
  const at = () => {
    const v = reading(props.app.doc(), 'motion')
    return v.state === 'value' ? v.at : undefined
  }
  const write = (x: number, y: number) => {
    const next = writeScale([{ ...across, at: x }, { ...up, at: y }])
    const now = at()
    // 点が動いていないのに書かない(仮置きの `~` を外さない)
    if (now && writeScale([{ ...across, at: now[0] }, { ...up, at: now[1] }]) === next) return
    props.app.decide('motion', next)
  }
  const point = (e: PointerEvent) => {
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect()
    write((e.clientX - box.left) / box.width, 1 - (e.clientY - box.top) / box.height)
  }
  const key = (e: KeyboardEvent) => {
    const step: Record<string, [number, number]> = {
      ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1],
    }
    const move = step[e.key]
    if (!move) return
    e.preventDefault()
    const [x, y] = at() ?? [0.5, 0.5]
    write(x + move[0], y + move[1])
  }
  return (
    <div class="plane">
      <p class="note">しかくの 中を ゆびで うごかして きめよう。やじるしキーでも うごかせるよ</p>
      <div class="plane-grid">
        <span class="end top">{up.right}</span>
        <span class="end left">{across.left}</span>
        <div
          class="pad"
          role="application"
          aria-label={`動き: 横は ${across.left} から ${across.right}、縦は ${up.left} から ${up.right}。やじるしキーでも うごかせます`}
          tabindex="0"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            props.app.startStroke()
            point(e)
          }}
          onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && point(e)}
          onPointerUp={() => props.app.endStroke()}
          onPointerCancel={() => props.app.endStroke()}
          onKeyDown={key}
        >
          <For each={CORNERS}>
            {(corner) => (
              <span class={`corner x${corner.x} y${corner.y}`}>
                {corner.gain}
                <small>{corner.cost}</small>
              </span>
            )}
          </For>
          <Show when={at()}>
            {(p) => <span class="dot" style={{ left: `${p()[0] * 100}%`, top: `${(1 - p()[1]) * 100}%` }} />}
          </Show>
        </div>
        <span class="end right-end">{across.right}</span>
        <span class="end bottom">{up.left}</span>
      </div>
    </div>
  )
}
