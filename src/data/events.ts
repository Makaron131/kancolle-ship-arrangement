// MVP：活动锁船规则硬编码（后续可换成多活动数据文件）
export interface LockBoxDef {
  id: string
  /** 框标题，如 E1·E2 */
  label: string
  /** 该贴条覆盖的关卡 */
  maps: string[]
}

export interface CompositeDef {
  id: string
  label: string
  maps: string[]
  /** 可用船 = 所有已贴条船 - 这些框里的船 */
  exclude: string[]
}

export interface LockEvent {
  id: string
  name: string
  boxes: LockBoxDef[]
  composites: CompositeDef[]
}

export const lockEvents: LockEvent[] = [
  {
    id: '2015summer',
    name: '2015 年夏活 · 反击！第二次SN作战',
    boxes: [
      { id: 'a', label: '① E1 · E2', maps: ['E-1', 'E-2'] },
      { id: 'b', label: '② E3 · E6', maps: ['E-3', 'E-6'] },
      { id: 'c', label: '③ E4', maps: ['E-4'] },
      { id: 'd', label: '④ E5', maps: ['E-5'] },
    ],
    composites: [{ id: 'e7', label: 'E7', maps: ['E-7'], exclude: ['d'] }],
  },
]
