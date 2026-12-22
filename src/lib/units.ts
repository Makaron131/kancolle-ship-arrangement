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
