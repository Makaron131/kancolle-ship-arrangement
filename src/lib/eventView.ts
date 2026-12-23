import type { EventMap, LockEvent } from '../data/events'

/** 贴条框里的一个关卡：关卡号 + 关卡名 + 推荐编成 */
export interface BoxMap {
  label: string
  name: string
  fleet: string
  combinedText: string
}

/** 右侧一个贴条框：贴条名 + 它覆盖的关卡（按关卡顺序） */
export interface BoxView {
  id: string
  label: string
  maps: string[]
  details: BoxMap[]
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
  fleetNote: string
  route: string
  /** '是' / '否' / '' */
  aswText: string
  /** '联合舰队' / '单舰队' / '' */
  combinedText: string
  difficulty: string
  /** 锁船说明，如 '初动作战'、'不锁'、'禁用 西部方面' */
  lockText: string
}

function combinedTextOf(m: EventMap): string {
  if (m.combined === true) return '联合舰队'
  if (m.combined === false) return '单舰队'
  return ''
}

/** 这一关会贴到的所有贴条（一关两贴条时按 tag、extraTags 顺序） */
export function lockTagsOf(map: EventMap): string[] {
  if (map.lock.kind !== 'lock') return []
  return [map.lock.tag, ...(map.lock.extraTags ?? [])]
}

export function lockTextOf(map: EventMap): string {
  if (map.lock.kind === 'lock') return lockTagsOf(map).join(' / ')
  if (map.lock.kind === 'free') return '不锁'
  return '禁用 ' + map.lock.tags.join('、')
}

/** 贴条框：按关卡顺序扫 maps，贴条首次出现的顺序即框的顺序 */
export function boxesOf(event: LockEvent): BoxView[] {
  const order: string[] = []
  for (const m of event.maps) {
    for (const tag of lockTagsOf(m)) if (!order.includes(tag)) order.push(tag)
  }
  return order.map((tag) => {
    const maps = event.maps.filter((m) => lockTagsOf(m).includes(tag))
    return {
      id: tag,
      label: tag,
      maps: maps.map((m) => m.label),
      details: maps.map((m) => ({
        label: m.label,
        name: m.name ?? '',
        fleet: m.fleet ?? '',
        combinedText: combinedTextOf(m),
      })),
    }
  })
}

export function excludesOf(event: LockEvent): ExcludeView[] {
  return event.maps
    .filter((m) => m.lock.kind === 'exclude')
    .map((m) => {
      const tags = m.lock.kind === 'exclude' ? m.lock.tags : []
      return { label: m.label, maps: [m.label], exclude: tags, excludedLabels: tags }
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
    fleetNote: m.fleetNote ?? '',
    route: m.route ?? '',
    aswText: m.asw === true ? '是' : m.asw === false ? '否' : '',
    combinedText: combinedTextOf(m),
    difficulty: m.difficulty ? '☆x' + m.difficulty : '',
    lockText: lockTextOf(m),
  }))
}
