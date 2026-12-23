import type { Card, Form } from '../types'
import dualForms from '../data/dualForms.json'

/**
 * 可分配单元：贴条的最小单位。
 * 普通船 = 1 个 unit（key 就是船名）；玩家会留 2 号机保留双形态的船（dualForms.json）
 * 拆成 2 个 unit（改装前 / 改装后），两条互不影响、可分别贴条。
 */
export interface Unit {
  /** 分配主键 */
  key: string
  /** 展示名 */
  label: string
  card: Card
  /** 该 unit 可选的形态（组内） */
  forms: Form[]
}

type DualGroup = { key: string; label: string; forms: string[] }
const DUAL = dualForms as Record<string, DualGroup[]>

export function buildUnits(cards: Card[]): Unit[] {
  const out: Unit[] = []
  for (const card of cards) {
    const groups = DUAL[card.card]
    if (groups?.length) {
      for (const g of groups) {
        const forms = g.forms
          .map((id) => card.forms.find((f) => f.id === id))
          .filter((f): f is Form => !!f)
        if (forms.length) out.push({ key: g.key, label: g.label, card, forms })
      }
    } else {
      out.push({ key: card.card, label: card.card, card, forms: card.forms })
    }
  }
  return out
}

/**
 * 默认形态：该 unit 的 forms 最后一条（按图鉴编号升序，最后一条即最新实装的形态）。
 * 少数默认落到变体（如加贺改二护）的情况，用户手动改一次即可。
 */
export function defaultFormOfUnit(unit: Unit): Form | undefined {
  return unit.forms[unit.forms.length - 1]
}

function numOf(id: string): number {
  const m = /^(\d+)/.exec(id)
  return m ? Number(m[1]) : 9999
}

export interface UnitGroup {
  /** 类别名；不分组的单组为 '' */
  category: string
  items: string[]
}

/**
 * 把一个框里的 unit 按「当前形态的类别」分组：类别按 categoryOrder 排，
 * 组内按图鉴号升序。只有一个类别时不加组标题（返回单组，category 为空串）。
 */
export function groupUnitsByCategory(
  keys: string[],
  unitBy: Map<string, Unit>,
  categoryOf: (unitKey: string) => string | undefined,
  categoryOrder: string[],
): UnitGroup[] {
  const map = new Map<string, string[]>()
  for (const k of keys) {
    const cat = categoryOf(k) ?? '其他'
    const list = map.get(cat)
    if (list) list.push(k)
    else map.set(cat, [k])
  }
  if (map.size <= 1) return [{ category: '', items: keys }]

  const orderOf = (cat: string) => {
    const i = categoryOrder.indexOf(cat)
    return i < 0 ? categoryOrder.length : i
  }
  const idOf = (k: string) => numOf(unitBy.get(k)?.forms[0]?.id ?? '')

  return [...map.entries()]
    .map(([category, items]) => ({
      category,
      items: [...items].sort((a, b) => idOf(a) - idOf(b)),
    }))
    .sort((a, b) => orderOf(a.category) - orderOf(b.category))
}

/** 统计一批 unit 的类别计数：按类别顺序，只返回有数据的类别 */
export function countUnitsByCategory(
  keys: string[],
  categoryOf: (unitKey: string) => string | undefined,
  categoryOrder: string[],
): { category: string; count: number }[] {
  const n = new Map<string, number>()
  for (const k of keys) {
    const cat = categoryOf(k) ?? '其他'
    n.set(cat, (n.get(cat) ?? 0) + 1)
  }
  const orderOf = (cat: string) => {
    const i = categoryOrder.indexOf(cat)
    return i < 0 ? categoryOrder.length : i
  }
  return [...n.entries()]
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => orderOf(a.category) - orderOf(b.category))
}
