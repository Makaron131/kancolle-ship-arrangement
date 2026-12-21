import type { EventMap, LockEvent } from '../data/events'

/** 右侧一个贴条框：一个 tag + 它覆盖的关卡 */
export interface BoxView {
  id: string
  label: string
  maps: string[]
}

/** 组合关：不锁船，但禁用某些贴条的船 */
export interface ExcludeView {
  label: string
  maps: string[]
  exclude: string[]
  excludedLabels: string[]
}

/** 自由关：不锁船，全部船可用 */
export interface FreeView {
  label: string
  maps: string[]
}

/** 关卡一览表的一行 */
export interface MapRow {
  label: string
  name: string
  fleet: string
  /** 锁船说明，如 '①'、'不锁'、'禁用 ④' */
  lockText: string
}

function tagName(event: LockEvent, tagId: string): string {
  return event.tags.find((t) => t.id === tagId)?.name ?? tagId
}

export function lockTextOf(event: LockEvent, map: EventMap): string {
  if (map.lock.kind === 'lock') return tagName(event, map.lock.tag)
  if (map.lock.kind === 'free') return '不锁'
  return '禁用 ' + map.lock.tags.map((t) => tagName(event, t)).join('、')
}

/** 贴条框：按 tags 顺序，每个 tag 收集它的关卡 */
export function boxesOf(event: LockEvent): BoxView[] {
  return event.tags.map((t) => ({
    id: t.id,
    label: t.name,
    maps: event.maps
      .filter((m) => m.lock.kind === 'lock' && m.lock.tag === t.id)
      .map((m) => m.label),
  }))
}

export function excludesOf(event: LockEvent): ExcludeView[] {
  return event.maps
    .filter((m) => m.lock.kind === 'exclude')
    .map((m) => {
      const tags = m.lock.kind === 'exclude' ? m.lock.tags : []
      return {
        label: m.label,
        maps: [m.label],
        exclude: tags,
        excludedLabels: tags.map((t) => tagName(event, t)),
      }
    })
}

export function freesOf(event: LockEvent): FreeView[] {
  return event.maps
    .filter((m) => m.lock.kind === 'free')
    .map((m) => ({ label: m.label, maps: [m.label] }))
}

export function mapRowsOf(event: LockEvent): MapRow[] {
  return event.maps.map((m) => ({
    label: m.label,
    name: m.name ?? '',
    fleet: m.fleet ?? '',
    lockText: lockTextOf(event, m),
  }))
}
