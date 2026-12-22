// 锁船分配的纯逻辑（可单测）
/**
 * 框 id → 该框里的 unit key（见 lib/units：普通船=船名，双形态船=船名#组）。
 * 形态不进分配：展示哪个形态只看全局映射 kc.formPref.v1。
 */
export type Assignments = Record<string, string[]>

/** 读回来的数据做清洗：未知框/未知 unit/重复 unit 都丢掉 */
export function sanitize(
  raw: unknown,
  boxIds: string[],
  validUnits: Set<string>,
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
      const unit = typeof item === 'string' ? item : ''
      if (!unit || !validUnits.has(unit) || seen.has(unit)) {
        dropped++
        continue
      }
      seen.add(unit)
      value[id].push(unit)
    }
  }
  return { value, dropped }
}

/** 这个 unit 现在在哪个框 */
export function boxOfUnit(assignments: Assignments, unit: string): string | null {
  for (const [boxId, list] of Object.entries(assignments)) {
    if (list.includes(unit)) return boxId
  }
  return null
}

/** 组合关可用 unit = 所有已贴条的 unit - exclude 框里的 unit（按 unit 列，不按船合并） */
export function compositeUnits(assignments: Assignments, exclude: string[]): string[] {
  const out: string[] = []
  for (const [boxId, list] of Object.entries(assignments)) {
    if (exclude.includes(boxId)) continue
    for (const unit of list) if (!out.includes(unit)) out.push(unit)
  }
  return out
}

export function totalAssigned(assignments: Assignments): number {
  return Object.values(assignments).reduce((n, l) => n + l.length, 0)
}
