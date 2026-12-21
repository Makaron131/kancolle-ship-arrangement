import type { CategoryNode, Card, Form } from '../types'

export interface TreeClass {
  name: string
  forms: Form[]
}

export interface TreeSeries {
  name: string
  classes: TreeClass[]
}

export interface TreeCategory {
  name: string
  total: number
  series: TreeSeries[]
}

/** 按 类别 -> 系别 -> 型号 组装树（只保留 keepIds 里的形态） */
export function buildTree(
  categories: CategoryNode[],
  cards: Card[],
  keepIds: Set<string>,
): TreeCategory[] {
  const out: TreeCategory[] = []
  for (const cat of categories) {
    const bySeries = new Map<string, Map<string, Form[]>>()
    let total = 0
    for (const form of cards.flatMap((c) => c.forms)) {
      if (form.category !== cat.name) continue
      if (!keepIds.has(form.id)) continue
      total++
      if (!bySeries.has(form.series)) bySeries.set(form.series, new Map())
      const byClass = bySeries.get(form.series)!
      if (!byClass.has(form.class)) byClass.set(form.class, [])
      byClass.get(form.class)!.push(form)
    }
    if (!total) continue
    const series: TreeSeries[] = [...bySeries.entries()].map(([name, byClass]) => ({
      name,
      classes: cat.classes
        .filter((k) => byClass.has(k.name))
        .map((k) => ({ name: k.name, forms: byClass.get(k.name)! })),
    }))
    out.push({ name: cat.name, total, series })
  }
  return out
}
