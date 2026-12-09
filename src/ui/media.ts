import { createSignal, onCleanup } from 'solid-js'

/** 左右に並べる条件。styles/app.css の @media と同じ */
export const WIDE = '(min-width: 900px), (orientation: landscape) and (min-width: 640px)'
/** 横向きのスマホのように、高さが足りない画面。styles/app.css の @media と同じ */
export const SHORT = '(max-height: 500px)'
export const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

export function useMedia(query: string) {
  const media = matchMedia(query)
  const [matches, setMatches] = createSignal(media.matches)
  const update = () => setMatches(media.matches)
  media.addEventListener('change', update)
  onCleanup(() => media.removeEventListener('change', update))
  return matches
}
