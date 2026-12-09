// 決める欄

import { For, Match, Show, Switch, createEffect } from 'solid-js'
import { SHELF, missingForPlay, reading, shelfItem, unknownItems, type ItemId } from '../kit/kakurenbo'
import { Cards } from './Cards'
import { Plane } from './Plane'
import { Question } from './Question'
import { Softness } from './Softness'
import { HOLES, Story } from './Story'
import { Words } from './Words'
import { NotYet, StateNote } from './common'
import type { AppStore } from './store'

function ItemButtons(props: { app: AppStore; ids: ItemId[] }) {
  return (
    <div class="row">
      <For each={props.ids}>
        {(id) => (
          <button type="button" data-open={id} onClick={() => props.app.setSelected(id)}>
            {shelfItem(id).label}
          </button>
        )}
      </For>
    </div>
  )
}

export function Decide(props: { app: AppStore; showMissing: boolean }) {
  let current!: HTMLElement
  let scroller!: HTMLElement
  const other = () => {
    const id = props.app.selected()
    return id && !HOLES.includes(id) ? id : null
  }
  const nulls = () => SHELF.filter((s) => reading(props.app.doc(), s.id).state === 'null').map((s) => s.id)

  // 開いた項目が見える所まで動かす
  createEffect(() => {
    const id = props.app.selected()
    if (!id) return
    queueMicrotask(() => {
      if (HOLES.includes(id)) scroller.scrollTo({ top: 0 })
      else current.scrollIntoView({ block: 'nearest' })
    })
  })

  return (
    <main class="decide" ref={scroller}>
      <Show when={props.showMissing && missingForPlay(props.app.doc()).length > 0}>
        <section class="missing">
          <h2>あそぶには、これを きめてね</h2>
          <ItemButtons app={props.app} ids={missingForPlay(props.app.doc())} />
        </section>
      </Show>
      <Story app={props.app} />
      <section class="current" ref={current}>
        <h2>いま きめている こと</h2>
        <Show
          when={other()}
          keyed
          fallback={
            <p class="note">
              {props.app.selected() ? '上の おはなしで きめよう' : 'ぼやけている所を さわると、しつもんが 出るよ'}
            </p>
          }
        >
          {(id) => (
            <div data-testid={`item-${id}`}>
              <h3>{shelfItem(id).label}</h3>
              <Switch>
                <Match when={shelfItem(id).method === 'words'}>
                  <Words app={props.app} id={id} />
                </Match>
                <Match when={true}>
                  <StateNote app={props.app} id={id} />
                  <Switch>
                    <Match when={shelfItem(id).method === 'question'}>
                      <Question app={props.app} id={id} />
                    </Match>
                    <Match when={shelfItem(id).method === 'cards'}>
                      <Cards app={props.app} />
                    </Match>
                    <Match when={shelfItem(id).method === 'plane'}>
                      <Plane app={props.app} />
                    </Match>
                    <Match when={shelfItem(id).method === 'touch'}>
                      <Softness app={props.app} />
                    </Match>
                  </Switch>
                  <NotYet app={props.app} id={id} />
                </Match>
              </Switch>
            </div>
          )}
        </Show>
      </section>
      <Show when={nulls().length > 0}>
        <section>
          <h2>「ない」と きめた こと</h2>
          <ItemButtons app={props.app} ids={nulls()} />
        </section>
      </Show>
      <Show when={unknownItems(props.app.doc()).length > 0}>
        <section class="unknown">
          <h2>この試作では えがけない こと</h2>
          <ul>
            <For each={unknownItems(props.app.doc())}>
              {(item) => (
                <li>
                  {item.scene ? `${item.scene} / ` : ''}
                  {item.name}
                </li>
              )}
            </For>
          </ul>
        </section>
      </Show>
    </main>
  )
}
