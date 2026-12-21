import { computed, reactive, ref, watch } from 'vue'
import type { Card } from '../types'
import type { LockEvent } from '../data/events'
import { sanitize, totalAssigned, type Assignments } from '../lib/lock'
import { boxesOf } from '../lib/eventView'

// v2：框 id 从 a/b/c/d 换成贴条名，旧数据直接丢弃
const storageKey = (eventId: string) => `kc.lock.${eventId}.v2`

/**
 * 锁船分配：按活动分别存 localStorage（kc.lock.<eventId>.v1），切活动各自恢复。
 * 拖的单位是「船」（卡片），每条记录带一个选用形态 id。
 */
export function useLockStore(cards: Card[], initialEvent: LockEvent) {
  const validCards = new Set(cards.map((c) => c.card))
  const validForms = new Set(cards.flatMap((c) => c.forms.map((f) => f.id)))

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
      validCards,
      validForms,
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

  function assign(boxId: string, card: string, form: string) {
    // 一艘船只能在一个框
    for (const [id, list] of Object.entries(state)) {
      if (id === boxId) continue
      const i = list.findIndex((a) => a.card === card)
      if (i >= 0) list.splice(i, 1)
    }
    const list = state[boxId] ?? (state[boxId] = [])
    const exist = list.find((a) => a.card === card)
    if (exist) exist.form = form
    else list.push({ card, form })
  }

  function remove(boxId: string, card: string) {
    const list = state[boxId] ?? []
    const i = list.findIndex((a) => a.card === card)
    if (i >= 0) list.splice(i, 1)
  }

  function setForm(boxId: string, card: string, form: string) {
    const a = (state[boxId] ?? []).find((x) => x.card === card)
    if (a) a.form = form
  }

  function clearAll() {
    for (const id of Object.keys(state)) state[id] = []
  }

  const assignedCount = computed(() => totalAssigned(state))

  return { event, state, dropped, assignedCount, assign, remove, setForm, clearAll }
}
