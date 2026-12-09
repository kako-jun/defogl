import { Decide } from './Decide'
import { Guide, guideText } from './Guide'
import { Preview } from './Preview'
import { createAppStore } from './store'

export function App() {
  const app = createAppStore()
  const undo = (extra: string) => (
    <button type="button" class={extra} disabled={!app.canUndo()} onClick={() => app.undo()}>
      もどす
    </button>
  )
  return (
    <div class="app">
      <header class="header">
        <span class="brand">DEFOGL</span>
        <h1>{app.doc().title ?? 'かくれんぼ'}</h1>
        {undo('wide-only')}
      </header>
      <Guide text={guideText(app)} />
      <Decide app={app} showMissing={false} />
      <div class="right">
        <div class="preview-pane">
          <Preview app={app} />
        </div>
      </div>
      <footer class="footer">{undo('')}</footer>
    </div>
  )
}
