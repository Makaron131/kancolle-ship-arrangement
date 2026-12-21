import type { FilterState, ViewMode } from '../types'

export interface UrlState extends FilterState {
  view: ViewMode
}

const KEYS: (keyof UrlState)[] = ['text', 'category', 'series', 'cls', 'view']

/** 从 location.search 读回状态（刷新 / 分享链接可还原） */
export function readUrlState(search = window.location.search): Partial<UrlState> {
  const p = new URLSearchParams(search)
  const out: Partial<UrlState> = {}
  for (const k of KEYS) {
    const v = p.get(k)
    if (v) out[k] = v as never
  }
  if (out.view && out.view !== 'cards' && out.view !== 'tree') delete out.view
  return out
}

/** 写回地址栏（replace 不产生历史记录）；不动其它参数（如 page） */
export function writeUrlState(state: UrlState): void {
  const p = new URLSearchParams(window.location.search)
  for (const k of KEYS) p.delete(k)
  for (const k of KEYS) {
    const v = state[k]
    if (v && !(k === 'view' && v === 'cards')) p.set(k, String(v))
  }
  const qs = p.toString()
  const url = window.location.pathname + (qs ? '?' + qs : '') + window.location.hash
  window.history.replaceState(null, '', url)
}
