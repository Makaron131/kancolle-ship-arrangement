// 活动数据：目前手写，后续可由 build.py 从 wiki 抓取生成
export interface LockTag {
  id: string
  /** 展示名，如 '①' 或贴条原名 */
  name: string
}

export interface EventMap {
  /** 活动内唯一，如 'E-1' */
  id: string
  /** 展示用短名，如 'E1' */
  label: string
  /** 关卡名（可选） */
  name?: string
  /** 推荐编成文字（可选），如 '2BB4CV'、'2BB4CV + 1CL1CLT4DD（联合舰队）' */
  fleet?: string
  lock: { kind: 'lock'; tag: string } | { kind: 'free' } | { kind: 'exclude'; tags: string[] }
}

export interface LockEvent {
  /** 同时作为 localStorage 命名空间 */
  id: string
  name: string
  tags: LockTag[]
  maps: EventMap[]
}

const summerMaps: EventMap[] = [
  { id: 'E-1', label: 'E1', lock: { kind: 'lock', tag: 'a' } },
  { id: 'E-2', label: 'E2', lock: { kind: 'lock', tag: 'a' } },
  { id: 'E-3', label: 'E3', lock: { kind: 'lock', tag: 'b' } },
  { id: 'E-4', label: 'E4', lock: { kind: 'lock', tag: 'c' } },
  { id: 'E-5', label: 'E5', lock: { kind: 'lock', tag: 'd' } },
  { id: 'E-6', label: 'E6', lock: { kind: 'lock', tag: 'b' } },
  { id: 'E-7', label: 'E7', lock: { kind: 'exclude', tags: ['d'] } },
]

const autumnMaps: EventMap[] = [
  { id: 'E-1', label: 'E1', lock: { kind: 'lock', tag: 'a' } },
  { id: 'E-2', label: 'E2', lock: { kind: 'lock', tag: 'a' } },
  { id: 'E-3', label: 'E3', lock: { kind: 'lock', tag: 'a' } },
  { id: 'E-4', label: 'E4', lock: { kind: 'lock', tag: 'b' } },
  { id: 'E-5', label: 'E5', lock: { kind: 'free' } },
]

export const lockEvents: LockEvent[] = [
  {
    id: '2015summer',
    name: '2015 年夏活 · 反击！第二次SN作战',
    tags: [
      { id: 'a', name: '①' },
      { id: 'b', name: '②' },
      { id: 'c', name: '③' },
      { id: 'd', name: '④' },
    ],
    maps: summerMaps,
  },
  {
    id: '2015autumn',
    name: '2015 年秋活',
    tags: [
      { id: 'a', name: '①' },
      { id: 'b', name: '②' },
    ],
    maps: autumnMaps,
  },
]

export function findEvent(id: string): LockEvent {
  return lockEvents.find((e) => e.id === id) ?? lockEvents[0]
}
