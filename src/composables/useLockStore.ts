import { computed, reactive, ref, watch } from 'vue'
import type { LockEvent } from '../data/events'
import { sanitize, totalAssigned, type Assignments } from '../lib/lock'
import { boxesOf } from '../lib/eventView'
import { defaultFormOfUnit, type Unit } from '../lib/units'

// v4：分配存 unit key（双形态船拆成两条），形态仍只看全局 kc.formPref.v1
const storageKey = (eventId: string) => `kc.lock.${eventId}.v4`
/** 记住用户给每条船手动选的形态：{ 船: 形态id } */
const formPrefKey = 'kc.formPref.v1'

function readFormPref(): Record<string, string> {
  try {
    const s = localStorage.getItem(formPrefKey)
    const o = s ? JSON.parse(s) : null
    return o && typeof o === 'object' ? (o as Record<string, string>) : {}
  } catch {
    return {}
  }
}

/**
 * 锁船分配：按活动分别存 localStorage（kc.lock.<eventId>.v1），切活动各自恢复。
 * 拖的单位是「船」（卡片），每条记录带一个选用形态 id。
 */
export function useLockStore(units: Unit[], initialEvent: LockEvent) {
  const validUnits = new Set(units.map((u) => u.key))
  const validForms = new Set(units.flatMap((u) => u.forms.map((f) => f.id)))
  const unitBy = new Map(units.map((u) => [u.key, u]))
  const formPref = reactive<Record<string, string>>(readFormPref())

  const event = ref(initialEvent)
  const dropped = ref(0)
  const state = reactive<Assignments>({})

  function readRaw(eventId: string): unknown {
    try {
      const s = localStorage.getItem(storageKey(eventId))
      return s ? JSON.parse(s) : null
    } catch {
      return null
    }
  }

  function load() {
    const { value, dropped: d } = sanitize(
      readRaw(event.value.id),
      boxesOf(event.value).map((b) => b.id),
      validUnits,
    )
    for (const k of Object.keys(state)) delete state[k]
    Object.assign(state, value)
    dropped.value = d
  }

  load()
  watch(event, load)

  watch(
    state,
    (v) => {
      try {
        localStorage.setItem(storageKey(event.value.id), JSON.stringify(v))
      } catch {
        /* 存储不可用（隐私模式等）时静默降级为仅内存 */
      }
    },
    { deep: true },
  )

  /** 该 unit 用哪个形态：用户上次选过的优先，否则用该 unit 最后一条形态 */
  function defaultForm(unitKey: string): string | undefined {
    const u = unitBy.get(unitKey)
    if (!u?.forms.length) return undefined
    const pref = formPref[unitKey]
    if (pref && u.forms.some((f) => f.id === pref)) return pref
    return defaultFormOfUnit(u)?.id
  }

  watch(
    formPref,
    (v) => {
      try {
        localStorage.setItem(formPrefKey, JSON.stringify(v))
      } catch {
        /* 存储不可用时静默降级 */
      }
    },
    { deep: true },
  )

  function assign(boxId: string, unit: string) {
    // 一个 unit 只能在一个框
    for (const [id, list] of Object.entries(state)) {
      if (id === boxId) continue
      const i = list.indexOf(unit)
      if (i >= 0) list.splice(i, 1)
    }
    const list = state[boxId] ?? (state[boxId] = [])
    if (!list.includes(unit)) list.push(unit)
  }

  function remove(boxId: string, unit: string) {
    const list = state[boxId] ?? []
    const i = list.indexOf(unit)
    if (i >= 0) list.splice(i, 1)
  }

  /** 改形态只动全局映射（跨活动通用），不碰分配 */
  function setForm(unit: string, form: string) {
    if (validForms.has(form)) formPref[unit] = form
  }

  function clearAll() {
    for (const id of Object.keys(state)) state[id] = []
  }

  const assignedCount = computed(() => totalAssigned(state))

  return {
    event,
    state,
    dropped,
    assignedCount,
    assign,
    remove,
    setForm,
    clearAll,
    defaultForm,
    formPref,
  }
}
