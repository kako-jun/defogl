// canvas で使う色を、色トークン(styles/colors.css)から読む

const NAMES = [
  'bg', 'surface', 'surface-2', 'line', 'text', 'text-sub', 'accent', 'accent-text', 'fog', 'fog-text',
  'art-sky', 'art-sky-low', 'art-star', 'art-moon', 'art-moon-shade', 'art-hill-far', 'art-hill', 'art-ground',
  'art-ground-near', 'art-line', 'art-eye', 'art-white', 'art-black', 'art-brown', 'art-orange', 'art-stripe',
  'art-grain', 'art-grain-2', 'art-grass', 'art-grass-2', 'art-box', 'art-trunk', 'art-leaf', 'art-pink',
] as const

export type Colors = Record<(typeof NAMES)[number], string>

export function readColors(element: Element = document.documentElement): Colors {
  const style = getComputedStyle(element)
  return Object.fromEntries(NAMES.map((n) => [n, style.getPropertyValue(`--c-${n}`).trim()])) as Colors
}
