import { Show, createEffect, createSignal, onCleanup } from 'solid-js'
import { canPlay, newSource } from '../kit/kakurenbo'
import example from '../../examples/kakureru-neko.defogl.md?raw'
import { Decide } from './Decide'
import { FilePanel } from './FilePanel'
import { Guide, guideText } from './Guide'
import { Preview } from './Preview'
import { NOT_SAVED, SAVED, decodeUtf8, download, fileName } from './files'
import { SHORT, WIDE, useMedia } from './media'
import { createPlayer, howToPlay } from './player'
import { createAppStore } from './store'

export function App() {
  const app = createAppStore()
  const wide = useMedia(WIDE)
  const short = useMedia(SHORT)
  const player = createPlayer(app)
  /** 足りないまま「あそぶ」を押した */
  const [asked, setAsked] = createSignal(false)
  /** 利用者が開け閉めするまでは、画面の大きさで決める */
  const [fileChoice, setFileChoice] = createSignal<boolean | null>(null)
  const fileOpen = () => fileChoice() ?? (wide() && !short())
  /** 確認(ok と run がある)か、知らせ */
  const [dialog, setDialog] = createSignal<{ message: string; ok?: string; run?: () => void } | null>(null)
  let picker!: HTMLInputElement
  let filePane: HTMLDivElement | undefined

  // 確認・知らせは、開いたら内容を消さない側(いちばん後ろの「やめる」「とじる」)にフォーカスを移し、Escape で閉じる
  createEffect(() => {
    if (!dialog()) return
    queueMicrotask(() => document.querySelector<HTMLElement>('.dialog button:last-of-type')?.focus())
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setDialog(null)
    document.addEventListener('keydown', close)
    onCleanup(() => document.removeEventListener('keydown', close))
  })
  const openFile = async (file: File) => {
    const text = decodeUtf8(await file.arrayBuffer())
    if (text === null) {
      setDialog({ message: 'この ファイルは ひらけません。UTF-8 の 文字の ファイルを えらんでね' })
      return
    }
    // 本人が触っていた内容は、確かめてから入れ替える
    replace(text, 'いまの ないようを けして、えらんだ ファイルを ひらきます。いい？', 'ひらく', () => {})
  }
  const replace = (next: string, message: string, ok: string, after: () => void, always = false) => {
    app.flush()
    const run = () => {
      app.load(next)
      after()
    }
    if (always || app.touched()) setDialog({ message, ok, run })
    else run()
  }
  const closeOnNarrow = () => {
    if (!wide()) setFileChoice(false)
  }
  const toggleFile = (open: boolean) => {
    setFileChoice(open)
    if (open) queueMicrotask(() => filePane?.scrollIntoView({ block: 'nearest' }))
  }

  const undo = () => (
    <button type="button" disabled={!app.canUndo()} onClick={() => app.undo()}>
      もどす
    </button>
  )
  const openAndSave = () => (
    <>
      <button type="button" onClick={() => picker.click()}>
        ひらく
      </button>
      <button type="button" onClick={() => download(app.source(), fileName(app.doc().title))}>
        ほぞん
      </button>
    </>
  )
  const sampleAndNew = () => (
    <>
      <button
        type="button"
        onClick={() => replace(example, 'いまの ないようを けして、みほんを ひらきます。いい？', 'みほんを ひらく', closeOnNarrow)}
      >
        みほん
      </button>
      <button
        type="button"
        onClick={() =>
          replace(
            newSource(),
            'いまの ないようを けして、ぜんぶ ? から はじめます。いい？',
            'あたらしく する',
            closeOnNarrow,
            true,
          )
        }
      >
        あたらしく
      </button>
    </>
  )
  const playButton = () => (
    <Show
      when={player.game()}
      fallback={
        <button
          type="button"
          class="play"
          classList={{ primary: canPlay(app.doc()), notyet: !canPlay(app.doc()) }}
          onClick={() => {
            if (canPlay(app.doc())) {
              setAsked(false)
              app.setSelected(null)
              player.start()
              setFileChoice((open) => (wide() ? open : false))
            } else setAsked(true)
          }}
        >
          あそぶ
        </button>
      }
    >
      <button type="button" class="play" onClick={() => player.stop()}>
        やめる
      </button>
    </Show>
  )
  const fileButton = (label: string) => (
    <button type="button" aria-expanded={fileOpen()} onClick={() => toggleFile(!fileOpen())}>
      {label}
    </button>
  )

  return (
    <div class="app" classList={{ 'file-open': fileOpen() }}>
      <header class="header">
        <span class="brand">DEFOGL</span>
        <h1>{app.doc().title ?? 'かくれんぼ'}</h1>
        <Show
          when={wide()}
          fallback={
            <>
              {fileButton('ファイル')}
              {playButton()}
            </>
          }
        >
          {undo()}
          {openAndSave()}
          {sampleAndNew()}
          <Show when={short()}>
            {fileButton(fileOpen() ? 'ファイルを とじる' : 'ファイルを見る')}
            {playButton()}
          </Show>
        </Show>
      </header>
      <Guide text={guideText(app, player.game() !== null)} saved={app.saved()} />
      <Decide app={app} showMissing={asked()} />
      <div class="right">
        <div class="preview-pane">
          <Preview app={app} player={player} />
          <div class="play-bar">
            <p data-testid="how-to-play">{player.game() ? howToPlay(app.doc(), player.game()!) : ''}</p>
            <Show when={wide() && !short()}>{playButton()}</Show>
          </div>
        </div>
        <Show
          when={fileOpen()}
          fallback={
            <Show when={wide() && !short()}>
              <div class="file-closed">
                {fileButton('ファイルを見る')}
                <span class="note">{app.saved() ? SAVED : NOT_SAVED}</span>
              </div>
            </Show>
          }
        >
          <div class="file-pane" ref={filePane}>
            <FilePanel
              app={app}
              wide={wide()}
              onDropFile={openFile}
              onPick={() => {
                // 全面に開いているときは、閉じて光った場所を見せる
                if (!wide()) setFileChoice(false)
              }}
              actions={
                <Show
                  when={wide()}
                  fallback={
                    <>
                      {openAndSave()}
                      {sampleAndNew()}
                      <button type="button" onClick={() => toggleFile(false)}>
                        とじる
                      </button>
                    </>
                  }
                >
                  {openAndSave()}
                  <button type="button" onClick={() => toggleFile(false)}>
                    とじる
                  </button>
                </Show>
              }
            />
          </div>
        </Show>
      </div>
      <Show when={!wide()}>
        <footer class="footer">
          {undo()}
          {openAndSave()}
          <span class="note">{app.saved() ? SAVED : NOT_SAVED}</span>
        </footer>
      </Show>
      <input
        ref={picker}
        type="file"
        accept=".md,text/markdown,text/plain"
        hidden
        onChange={(e) => {
          const file = e.currentTarget.files?.[0]
          if (file) void openFile(file)
          e.currentTarget.value = ''
        }}
      />
      <Show when={dialog()}>
        {(d) => (
          <div class="dialog-back">
            <div class="dialog" role="alertdialog" aria-label="かくにん">
              <p>{d().message}</p>
              <div class="row">
                <Show when={d().ok}>
                  <button
                    type="button"
                    class="primary"
                    onClick={() => {
                      const run = d().run
                      setDialog(null)
                      run?.()
                    }}
                  >
                    {d().ok}
                  </button>
                </Show>
                <button type="button" onClick={() => setDialog(null)}>
                  {d().ok ? 'やめる' : 'とじる'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Show>
    </div>
  )
}
