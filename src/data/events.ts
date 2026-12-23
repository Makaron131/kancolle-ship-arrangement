// 活动数据：2015 夏起逐个从 wiki 解析，落在 src/data/events/*.json
import summer2015 from './events/2015summer.json'
import winter2016 from './events/2016winter.json'
import spring2016 from './events/2016spring.json'
import summer2016 from './events/2016summer.json'

export interface EventMap {
  /** 活动内唯一，如 'E-1' */
  id: string
  /** 展示用短名，如 'E1' */
  label: string
  /** 关卡名：海域译名 + 作战名合成一条 */
  name?: string
  /** 难度星数 */
  difficulty?: number
  /** 是否联合舰队（两队出击） */
  combined?: boolean
  /** 推荐编成文字 */
  fleet?: string
  /** 配装要点等补充说明 */
  fleetNote?: string
  /** 带路备注 */
  route?: string
  /** 是否需要反潜（Boss 是潜艇 / 流程要求对潜装备） */
  asw?: boolean
  /** 反潜判定的依据 */
  aswNote?: string
  lock: { kind: 'lock'; tag: string } | { kind: 'free' } | { kind: 'exclude'; tags: string[] }
}

export interface LockEvent {
  /** 同时作为 localStorage 命名空间 */
  id: string
  /** 时间简称，如 '2015夏' */
  time?: string
  name: string
  start?: string
  end?: string
  maps: EventMap[]
}

/** 2015 秋：占位，还没按 wiki 核对，先用手写规则 */
const autumn2015: LockEvent = {
  id: '2015autumn',
  time: '2015秋',
  name: '2015 年秋活（未核对）',
  maps: [
    { id: 'E-1', label: 'E1', lock: { kind: 'lock', tag: '①' } },
    { id: 'E-2', label: 'E2', lock: { kind: 'lock', tag: '①' } },
    { id: 'E-3', label: 'E3', lock: { kind: 'lock', tag: '①' } },
    { id: 'E-4', label: 'E4', lock: { kind: 'lock', tag: '②' } },
    { id: 'E-5', label: 'E5', lock: { kind: 'free' } },
  ],
}

export const lockEvents: LockEvent[] = [
  summer2015 as LockEvent,
  autumn2015,
  winter2016 as LockEvent,
  spring2016 as LockEvent,
  summer2016 as LockEvent,
]

export function findEvent(id: string): LockEvent {
  return lockEvents.find((e) => e.id === id) ?? lockEvents[0]
}
