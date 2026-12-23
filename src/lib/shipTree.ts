import type { CategoryNode, Card, Form } from '../types'
import { defaultFormOfUnit, type Unit } from './units'
import { cardPinyin } from '../generated/pinyin'

export interface TreeShip {
  unit: Unit
  card: Card
  /** 要展示的形态（当前形态 / 默认形态，用于头像和名字） */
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
  /** 类别筛选，如 '战舰(BB)' */
  category?: string
}

/** 卡片（船）可搜索的文本：船名 + 各形态的名/图鉴号/型号/系别/类别 */
export function cardSearchText(card: Card): string {
  return [
    card.card,
    ...card.forms.flatMap((f) => [f.name, f.id, f.no, f.class, f.series, f.category]),
    cardPinyin[card.card] ?? '',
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
  units: Unit[],
  filter: ShipFilter = {},
  /** 当前选中形态 id（默认形态 / 用户选择），用来决定头像和名字 */
  prefFormId?: (unitKey: string) => string | undefined,
): { tree: TreeCategory[]; matched: number } {
  // 查询里的空格去掉：「chang men」也能命中拼音「changmen」
  const q = (filter.query ?? '').replace(/\s+/g, '').toLowerCase()
  const series = filter.series ?? ''
  const cls = filter.class ?? ''
  const category = filter.category ?? ''

  const matchedCards = new Set<string>()
  const tree: TreeCategory[] = []
  for (const cat of categories) {
    if (category && cat.name !== category) continue
    const rows: { ship: TreeShip; sort: number }[] = []
    for (const unit of units) {
      const pref = prefFormId?.(unit.key)
      const form = (pref && unit.forms.find((f) => f.id === pref)) || defaultFormOfUnit(unit)
      if (!form || form.category !== cat.name) continue
      if (series && form.series !== series) continue
      if (cls && form.class !== cls) continue
      if (q && !cardSearchText(unit.card).includes(q)) continue
      matchedCards.add(unit.card.card)
      rows.push({
        ship: { unit, card: unit.card, form, series: form.series, class: form.class },
        sort: numOf(unit.forms[0].id),
      })
    }
    if (!rows.length) continue
    rows.sort((a, b) => a.sort - b.sort)
    tree.push({ name: cat.name, count: rows.length, ships: rows.map((r) => r.ship) })
  }
  return { tree, matched: matchedCards.size }
}
