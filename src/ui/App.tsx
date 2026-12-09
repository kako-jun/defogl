import { Show, createSignal } from 'solid-js'
import { canPlay, newSource } from '../kit/kakurenbo'
import example from '../../examples/kakureru-neko.defogl.md?raw'
import { Decide } from './Decide'
import { FilePanel } from './FilePanel'
import { Guide, guideText } from './Guide'
import { Preview } from './Preview'
import { download, fileName } from './files'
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
  const [confirming, setConfirming] = createSignal(false)
  let picker!: HTMLInputElement
  let filePane: HTMLDivElement | undefined

  const openFile = async (file: File) => app.load(await file.text())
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
        onClick={() => {
          app.load(example)
          if (!wide()) setFileChoice(false)
        }}
      >
        みほん
      </button>
      <button type="button" onClick={() => setConfirming(true)}>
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
      <Guide text={guideText(app, player.game() !== null)} />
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
                <span class="note">このブラウザに じどうで のこります</span>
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
          <span class="note">このブラウザに じどうで のこります</span>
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
      <Show when={confirming()}>
        <div class="dialog-back">
          <div class="dialog" role="alertdialog" aria-label="あたらしく する">
            <p>いまの ないようを けして、ぜんぶ ? から はじめます。いい？</p>
            <div class="row">
              <button
                type="button"
                class="primary"
                onClick={() => {
                  app.load(newSource())
                  setConfirming(false)
                  if (!wide()) setFileChoice(false)
                }}
              >
                あたらしく する
              </button>
              <button type="button" onClick={() => setConfirming(false)}>
                やめる
              </button>
            </div>
          </div>
        </div>
      </Show>
    </div>
  )
}
