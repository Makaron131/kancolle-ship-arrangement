import type { CategoryNode, Card, Form } from '../types'

export interface TreeShip {
  card: Card
  /** 该类别下的形态（用于显示头像/名字） */
  form: Form
  series: string
  class: string
}

export interface TreeCategory {
  name: string
  count: number
  ships: TreeShip[]
}

export interface ShipFilter {
  query?: string
  series?: string
  class?: string
}

/** 卡片（船）可搜索的文本：船名 + 各形态的名/图鉴号/型号/系别/类别 */
export function cardSearchText(card: Card): string {
  return [
    card.card,
    ...card.forms.flatMap((f) => [f.name, f.id, f.no, f.class, f.series, f.category]),
  ]
    .join(' ')
    .toLowerCase()
}

function numOf(id: string): number {
  const m = /^(\d+)/.exec(id)
  return m ? Number(m[1]) : 9999
}

/**
 * 类别 -> 船 两级树（型号、系别只作展示，不再分层）。
 * 一艘船的形态可能分属不同类别（大和 在 BB 和 BBV 都有形态），所以按「有哪些形态在这个类别」
 * 归位：跨类别的船会在多个类别里各出现一次（同一艘船，贴条状态一致）。
 */
export function buildShipTree(
  categories: CategoryNode[],
  cards: Card[],
  filter: ShipFilter = {},
): { tree: TreeCategory[]; matched: number } {
  const q = (filter.query ?? '').trim().toLowerCase()
  const series = filter.series ?? ''
  const cls = filter.class ?? ''

  const cardsByQuery = q ? cards.filter((c) => cardSearchText(c).includes(q)) : cards

  const tree: TreeCategory[] = []
  const matchedCards = new Set<string>()
  for (const cat of categories) {
    const seen = new Set<string>()
    const ships: TreeShip[] = []
    for (const card of cardsByQuery) {
      for (const form of card.forms) {
        if (form.category !== cat.name) continue
        if (series && form.series !== series) continue
        if (cls && form.class !== cls) continue
        if (seen.has(card.card)) continue
        seen.add(card.card)
        matchedCards.add(card.card)
        ships.push({ card, form, series: form.series, class: form.class })
      }
    }
    if (!ships.length) continue
    ships.sort((a, b) => numOf(a.form.id) - numOf(b.form.id))
    tree.push({ name: cat.name, count: ships.length, ships })
  }
  return { tree, matched: matchedCards.size }
}
