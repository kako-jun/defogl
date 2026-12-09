// さわって決める(やわらかさ): 押すとへこんで揺れる玉と、かたい←→やわらかい の帯

import { onCleanup } from 'solid-js'
import { reading, shelfItem } from '../kit/kakurenbo'
import { writeScale } from '../lang/write'
import { squash } from '../view/scene'
import type { AppStore } from './store'

export function Softness(props: { app: AppStore }) {
  const [axis] = shelfItem('feel').axes!
  let ball!: HTMLSpanElement
  let frame = 0
  const at = () => {
    const v = reading(props.app.doc(), 'feel')
    return v.state === 'value' ? v.at?.[0] : undefined
  }
  const press = () => {
    cancelAnimationFrame(frame)
    const start = performance.now()
    const step = () => {
      const since = (performance.now() - start) / 1000
      // 未定のうちは、へこまない
      const { squashX, squashY } = squash(at(), since)
      ball.style.transform = `scale(${squashX}, ${squashY})`
      if (since < 2) frame = requestAnimationFrame(step)
    }
    step()
  }
  onCleanup(() => cancelAnimationFrame(frame))
  // 値が動いていないのに書かない(触っただけで仮置きの `~` を外さない)
  const write = (input: HTMLInputElement) => {
    const now = at()
    if (now !== undefined && Math.round(now * 100) === Number(input.value)) return
    props.app.decide('feel', writeScale([{ ...axis, at: Number(input.value) / 100 }]))
  }
  return (
    <div class="softness">
      <p class="note">さわってみて、ちょうどいい やわらかさに しよう</p>
      <button type="button" class="ball-button" aria-label="たまを おす" onPointerDown={press} onClick={press}>
        <span ref={ball} class="ball" classList={{ unset: at() === undefined }} />
      </button>
      <div class="band">
        <span>{axis.left}</span>
        <input
          type="range"
          min="0"
          max="100"
          classList={{ unset: at() === undefined }}
          aria-label="やわらかさ"
          value={at() === undefined ? 50 : Math.round(at()! * 100)}
          onPointerDown={() => props.app.startStroke()}
          onInput={(e) => write(e.currentTarget)}
          onPointerUp={(e) => {
            // 未定のまま まん中を押したときは input が起きないので、ここで書く(同じ値なら書かない)
            write(e.currentTarget)
            props.app.endStroke()
          }}
          onPointerCancel={() => props.app.endStroke()}
        />
        <span>{axis.right}</span>
      </div>
    </div>
  )
}
