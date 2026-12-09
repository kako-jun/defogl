// ファイル欄: 書かれていく .defogl.md をそのまま表示する。広い画面では手で書き換えられる

import { For, Show, createEffect, createMemo, createSignal, on, onCleanup, type JSX } from 'solid-js'
import { shelfIdOf } from '../kit/kakurenbo'
import { ATTR_LINE, ITEM_LINE, parse } from '../lang/parse'
import { editorText, restoreEol } from '../lang/write'
import type { Doc, Line } from '../lang/types'
import { NOT_SAVED, SAVED } from './files'
import type { AppStore } from './store'

/** 書き終わってから読み直すまでの時間 */
const REREAD_MS = 400

function Text(props: { doc: Doc; line: Line }) {
  const parts = createMemo(() => {
    const { line, doc } = props
    const raw = line.raw
    if (line.kind === 'item') {
      const m = ITEM_LINE.exec(raw.replace(/\r$/, ''))
      const item = doc.items[line.item!]
      if (m) {
        const cut = m[1].length + m[2].length + m[3].length
        const state = item.provisional ? 'provisional' : item.value.kind === 'undefined' ? 'undefined' : 'value'
        return { head: raw.slice(0, cut), value: raw.slice(cut), state }
      }
    }
    const negation = line.kind === 'attr' && ATTR_LINE.exec(raw.replace(/\r$/, ''))?.[2].trim() === '違う'
    return { head: raw, value: '', state: negation ? 'negation' : line.kind }
  })
  return (
    <>
      <span class={`f-${parts().value ? 'item' : parts().state}`}>{parts().head}</span>
      <Show when={parts().value}>
        <span class={`f-${parts().state}`}>{parts().value}</span>
      </Show>
    </>
  )
}

export function FilePanel(props: {
  app: AppStore
  wide: boolean
  /** 見出しの右に並べるボタン */
  actions: JSX.Element
  onDropFile: (file: File) => void
  /** 行を押して項目が開いたとき */
  onPick: () => void
}) {
  const [draft, setDraft] = createSignal(props.app.source())
  const doc = createMemo(() => parse(draft()))
  let timer: number | undefined
  let area: HTMLTextAreaElement | undefined

  createEffect(
    on(props.app.source, (source) => {
      clearTimeout(timer)
      timer = undefined
      setDraft(source)
    }),
  )

  const flush = () => {
    if (timer === undefined) return
    clearTimeout(timer)
    timer = undefined
    // 入力欄は改行を LF にするので、元の改行の形と BOM を戻す
    props.app.commit(restoreEol(props.app.source(), draft()))
  }
  props.app.registerFlush(flush)
  const typed = (value: string) => {
    setDraft(value)
    clearTimeout(timer)
    timer = window.setTimeout(flush, REREAD_MS)
  }
  onCleanup(() => {
    flush()
    props.app.registerFlush(() => {})
    props.app.endStroke()
  })

  const pick = (index: number) => {
    const line = doc().lines[index]
    if (line?.item === undefined) return
    const id = shelfIdOf(doc().items[line.item])
    if (!id) return
    props.app.setSelected(id)
    props.onPick()
  }

  const problems = () => doc().lines.filter((l) => l.problem).length

  return (
    <section
      class="file"
      aria-label="ファイル"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        const file = e.dataTransfer?.files[0]
        if (file) props.onDropFile(file)
      }}
    >
      <div class="file-head">
        <h2>ファイル</h2>
        {props.actions}
      </div>
      <p class="note">
        行を おすと その場所が 光るよ。
        <Show when={props.wide}> ここは 書きかえられます。ファイルを ここに おいても ひらけます。</Show>
        {' '}
        {props.app.saved() ? SAVED : NOT_SAVED}
      </p>
      <Show when={problems() > 0}>
        <p class="note">
          <span class="f-problem-sample">きいろの しるし</span> は 読めなかった 行です（そのまま のこします）
        </p>
      </Show>
      <div class="file-body">
        <Show
          when={props.wide}
          fallback={
            <div class="lines">
              <For each={doc().lines}>
                {(line, i) => (
                  <Show
                    when={line.item !== undefined && shelfIdOf(doc().items[line.item])}
                    fallback={
                      <div classList={{ problem: !!line.problem }}>
                        <Text doc={doc()} line={line} />
                        {'​'}
                      </div>
                    }
                  >
                    <button type="button" class="line" classList={{ problem: !!line.problem }} onClick={() => pick(i())}>
                      <Text doc={doc()} line={line} />
                    </button>
                  </Show>
                )}
              </For>
            </div>
          }
        >
          <div class="editor">
            <pre aria-hidden="true">
              <For each={doc().lines}>
                {(line) => (
                  <div classList={{ problem: !!line.problem }} title={line.problem}>
                    <Text doc={doc()} line={line} />
                    {'​'}
                  </div>
                )}
              </For>
            </pre>
            <textarea
              ref={area}
              aria-label="ファイルの なかみ"
              spellcheck={false}
              value={editorText(draft())}
              onFocus={() => props.app.startStroke()}
              onInput={(e) => typed(e.currentTarget.value)}
              onBlur={() => {
                flush()
                props.app.endStroke()
              }}
              onClick={() => pick(area!.value.slice(0, area!.selectionStart).split('\n').length - 1)}
            />
          </div>
        </Show>
      </div>
    </section>
  )
}
