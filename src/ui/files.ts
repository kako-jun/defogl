// ファイルの出し入れと、このブラウザへの自動保存

const KEY = 'defogl.source'

export function loadSaved(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

/** 残せたら true */
export function save(source: string): boolean {
  try {
    localStorage.setItem(KEY, source)
    return true
  } catch {
    return false
  }
}

export function fileName(title: string | null): string {
  const base = (title ?? '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim()
  return `${base || 'かくれんぼ'}.defogl.md`
}

export function download(source: string, name: string) {
  const url = URL.createObjectURL(new Blob([source], { type: 'text/markdown;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
