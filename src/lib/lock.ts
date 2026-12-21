// 锁船分配的纯逻辑（可单测）
export interface Assignment {
  /** 卡片名（wiki 原船页）= 锁船的最小单位，改/改二不算另一艘船 */
  card: string
  /** 该船选用的形态 id */
  form: string
}

export type Assignments = Record<string, Assignment[]>

/** 读回来的数据做清洗：未知框/未知船/重复船/未知形态都丢掉 */
export function sanitize(
  raw: unknown,
  boxIds: string[],
  validCards: Set<string>,
  validForms: Set<string>,
): { value: Assignments; dropped: number } {
  const value: Assignments = {}
  for (const id of boxIds) value[id] = []
  let dropped = 0
  if (!raw || typeof raw !== 'object') return { value, dropped }
  const seen = new Set<string>()
  for (const id of boxIds) {
    const list = (raw as Assignments)[id]
    if (!Array.isArray(list)) continue
    for (const item of list) {
      if (!item || typeof item !== 'object') {
        dropped++
        continue
      }
      const card = String(item.card ?? '')
      const form = String(item.form ?? '')
      if (!validCards.has(card) || !validForms.has(form) || seen.has(card)) {
        dropped++
        continue
      }
      seen.add(card)
      value[id].push({ card, form })
    }
  }
  return { value, dropped }
}

/** 这张船现在在哪个框 */
export function boxOfCard(assignments: Assignments, card: string): string | null {
  for (const [boxId, list] of Object.entries(assignments)) {
    if (list.some((a) => a.card === card)) return boxId
  }
  return null
}

/** 组合关可用船 = 所有已贴条船 - exclude 框里的船 */
export function compositeCards(assignments: Assignments, exclude: string[]): string[] {
  const out: string[] = []
  for (const [boxId, list] of Object.entries(assignments)) {
    if (exclude.includes(boxId)) continue
    for (const a of list) if (!out.includes(a.card)) out.push(a.card)
  }
  return out
}

export function totalAssigned(assignments: Assignments): number {
  return Object.values(assignments).reduce((n, l) => n + l.length, 0)
}
