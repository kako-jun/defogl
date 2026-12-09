// 長い言葉は、案内や景色の中では途中で切って「…」を付ける(全文はおはなしと ファイル欄で読める)

export function shorten(text: string, max = 20): string {
  const chars = [...text]
  return chars.length <= max ? text : `${chars.slice(0, max - 1).join('')}…`
}
