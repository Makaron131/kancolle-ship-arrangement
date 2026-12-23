// 活动数据：2015 夏起逐个从 wiki 解析，落在 src/data/events/*.json
import summer2015 from './events/2015summer.json'
import autumn2015 from './events/2015autumn.json'
import winter2016 from './events/2016winter.json'
import spring2016 from './events/2016spring.json'
import summer2016 from './events/2016summer.json'
import autumn2016 from './events/2016autumn.json'
import winter2017 from './events/2017winter.json'
import spring2017 from './events/2017spring.json'
import summer2017 from './events/2017summer.json'
import autumn2017 from './events/2017autumn.json'
import winter2018 from './events/2018winter.json'
import winter2019 from './events/2019winter.json'
import spring2019 from './events/2019spring.json'
import winter2022 from './events/2022winter.json'
import earlyspring2023 from './events/2023earlyspring.json'
import springsummer2022 from './events/2022springsummer.json'
import summerearlyautumn2022 from './events/2022summerearlyautumn.json'
import spring2021 from './events/2021spring.json'
import summer2021 from './events/2021summer.json'
import autumn2021 from './events/2021autumn.json'
import mini2020 from './events/2020mini.json'
import rainy2020 from './events/2020rainysummer.json'
import autumnwinter2020 from './events/2020autumnwinter.json'
import summer2019 from './events/2019summer.json'
import autumn2019 from './events/2019autumn.json'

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
  /** extraTags：同一关按编成/出发点会贴两条不同贴条时，另一条写在这里 */
  lock:
    | { kind: 'lock'; tag: string; extraTags?: string[] }
    | { kind: 'free' }
    | { kind: 'exclude'; tags: string[] }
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

export const lockEvents: LockEvent[] = [
  summer2015 as LockEvent,
  autumn2015 as LockEvent,
  winter2016 as LockEvent,
  spring2016 as LockEvent,
  summer2016 as LockEvent,
  autumn2016 as LockEvent,
  winter2017 as LockEvent,
  spring2017 as LockEvent,
  summer2017 as LockEvent,
  autumn2017 as LockEvent,
  winter2018 as LockEvent,
  winter2019 as LockEvent,
  spring2019 as LockEvent,
  summer2019 as LockEvent,
  autumn2019 as LockEvent,
  mini2020 as LockEvent,
  rainy2020 as LockEvent,
  autumnwinter2020 as LockEvent,
  spring2021 as LockEvent,
  summer2021 as LockEvent,
  autumn2021 as LockEvent,
  winter2022 as LockEvent,
  springsummer2022 as LockEvent,
  summerearlyautumn2022 as LockEvent,
  earlyspring2023 as LockEvent,
]

export function findEvent(id: string): LockEvent {
  return lockEvents.find((e) => e.id === id) ?? lockEvents[0]
}
