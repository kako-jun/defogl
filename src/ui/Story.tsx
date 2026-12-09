// おはなし(穴あき作文): 誰が・どこに・どうすると・どうなる

import { Show } from 'solid-js'
import { reading, shelfItem, type ItemId } from '../kit/kakurenbo'
import { Words } from './Words'
import type { AppStore } from './store'

/** これより長い言葉は、穴の中で折り返してよい */
const LONG = 14

export const HOLES: ItemId[] = ['who', 'where', 'how', 'then']

function Hole(props: { app: AppStore; id: ItemId }) {
  const value = () => reading(props.app.doc(), props.id)
  const text = () => {
    const v = value()
    if (v.state === 'value') return v.text
    if (v.state === 'null') return 'なし'
    if (v.state === 'delegate') return 'おまかせ'
    return `${shelfItem(props.id).label}？`
  }
  const provisional = () => {
    const v = value()
    return v.state !== 'undefined' && v.provisional
  }
  const unknown = () => {
    const v = value()
    return v.state === 'undefined' && v.memo === '分からない'
  }
  return (
    <button
      type="button"
      class="hole"
      classList={{
        empty: value().state === 'undefined',
        provisional: provisional(),
        long: [...text()].length > LONG,
        open: props.app.selected() === props.id,
      }}
      data-hole={props.id}
      aria-expanded={props.app.selected() === props.id}
      onClick={() => props.app.setSelected(props.id)}
    >
      {text()}
      <Show when={provisional()}>
        <span class="tag">かり</span>
      </Show>
      <Show when={unknown()}>
        <span class="tag">わからない</span>
      </Show>
    </button>
  )
}

export function Story(props: { app: AppStore }) {
  const hole = () => {
    const id = props.app.selected()
    return id && HOLES.includes(id) ? id : null
  }
  return (
    <section class="story">
      <h2>おはなし</h2>
      <p class="sentence">
        <span class="phrase">
          <Hole app={props.app} id="who" />が
        </span>{' '}
        <span class="phrase">
          <Hole app={props.app} id="where" />に
        </span>{' '}
        かくれている。
        <br />
        <span class="phrase">
          <Hole app={props.app} id="how" />と
        </span>{' '}
        <span class="phrase">
          <Hole app={props.app} id="then" />。
        </span>
      </p>
      <Show when={hole()} keyed>
        {(id) => <Words app={props.app} id={id} />}
      </Show>
    </section>
  )
}
