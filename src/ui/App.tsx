import { Preview } from './Preview'
import { createAppStore } from './store'

export function App() {
  const app = createAppStore()
  return (
    <div class="app">
      <header class="header">
        <span class="brand">DEFOGL</span>
        <h1>{app.doc().title ?? 'かくれんぼ'}</h1>
      </header>
      <section class="guide" aria-label="つぎにやること">
        <h2>つぎに やること</h2>
        <p>おはなしの あなを うめてみよう。ぼやけている所を さわっても いいよ</p>
      </section>
      <main class="decide" />
      <div class="right">
        <div class="preview-pane">
          <Preview app={app} />
        </div>
      </div>
      <footer class="footer" />
    </div>
  )
}
