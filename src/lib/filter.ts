import type { Card, CardHit, FilterState, Form } from '../types'

export const EMPTY_FILTER: FilterState = { text: '', category: '', series: '', cls: '' }

/** 单个形态是否命中当前筛选 */
export function matchForm(form: Form, f: FilterState): boolean {
  if (f.category && form.category !== f.category) return false
  if (f.series && form.series !== f.series) return false
  if (f.cls && form.class !== f.cls) return false
  if (!f.text) return true
  const t = f.text.trim().toLowerCase()
  if (!t) return true
  return formSearchText(form).includes(t)
}

function formSearchText(form: Form): string {
  return [form.name, form.id, form.no, form.class, form.series, form.category, form.wikiPage]
    .join(' ')
    .toLowerCase()
}

/** 过滤出命中的卡片，并记录每张卡命中的形态下标 */
export function filterCards(cards: Card[], f: FilterState): CardHit[] {
  const out: CardHit[] = []
  for (const card of cards) {
    const hits: number[] = []
    card.forms.forEach((form, i) => {
      if (matchForm(form, f)) hits.push(i)
    })
    if (hits.length) out.push({ card, hits })
  }
  return out
}

/** 把 SearchBar 的输入做 150ms 防抖 */
export function debounce<T extends (...args: never[]) => void>(fn: T, ms = 150): T {
  let timer: ReturnType<typeof setTimeout> | undefined
  return ((...args: Parameters<T>) => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => fn(...args), ms)
  }) as T
}
