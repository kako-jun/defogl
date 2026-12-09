// ファイルの出し入れと、このブラウザへの自動保存

const KEY = 'defogl.source'
/** 最後に ひらいた・始めた内容。いまの内容がこれと違えば、本人が触っている */
const BASE_KEY = 'defogl.base'

export function loadBase(): string | null {
  try {
    return localStorage.getItem(BASE_KEY)
  } catch {
    return null
  }
}

export function saveBase(source: string) {
  try {
    localStorage.setItem(BASE_KEY, source)
  } catch {
    // 残せないことは save() の側で知らせる
  }
}

/** UTF-8 の文字ファイルとして読む。違えば null。BOM は残す */
export function decodeUtf8(bytes: ArrayBuffer | Uint8Array): string | null {
  try {
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
    return text.includes('\u0000') ? null : text
  } catch {
    return null
  }
}

export const NOT_SAVED = 'このブラウザには のこせません。ほぞん してね'
export const SAVED = 'このブラウザに じどうで のこります'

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
  // 長い題名で保存できなくならないように、40文字で切る
  const base = [...(title ?? '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim()].slice(0, 40).join('').trim()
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
