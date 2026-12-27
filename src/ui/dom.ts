type Kid = Node | string | null | undefined | false
type Props = Record<string, unknown>
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: (Kid | Kid[])[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener)
    else if (k === 'html') e.innerHTML = v as string
    else if (k === 'class') e.className = v as string
    else e.setAttribute(k, v === true ? '' : String(v))
  }
  e.append(...kids.flat().filter((k): k is Node | string => !!k || k === ''))
  return e
}
export const svg = (markup: string, cls = '') => { const t = h('span', { class: 'svg ' + cls, 'aria-hidden': 'true' }); t.innerHTML = markup; return t }
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
export const HEX: Record<string, string> = { W: '#f8f8f4', Y: '#ffd21f', G: '#12a150', B: '#1657c4', R: '#d0202f', O: '#ff7a1a', '.': '#8d9a97' }
