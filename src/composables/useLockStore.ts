import { computed, reactive, ref, watch } from 'vue'
import type { LockEvent } from '../data/events'
import type { Card } from '../types'
import { sanitize, totalAssigned, type Assignments } from '../lib/lock'

const storageKey = (eventId: string) => `kc.lock.${eventId}.v1`

/**
 * 单个活动的锁船分配：存 localStorage，刷新恢复。
 * 拖的单位是「船」（卡片），每条记录带一个选用形态 id。
 */
export function useLockStore(event: LockEvent, cards: Card[]) {
  const validCards = new Set(cards.map((c) => c.card))
  const validForms = new Set(cards.flatMap((c) => c.forms.map((f) => f.id)))

  const dropped = ref(0)
  const state = reactive<Assignments>(load())

  function load(): Assignments {
    let raw: unknown = null
    try {
      const s = localStorage.getItem(storageKey(event.id))
      if (s) raw = JSON.parse(s)
    } catch {
      raw = null
    }
    const { value, dropped: d } = sanitize(
      raw,
      event.boxes.map((b) => b.id),
      validCards,
      validForms,
    )
    dropped.value = d
    return value
  }

  watch(
    state,
    (v) => {
      try {
        localStorage.setItem(storageKey(event.id), JSON.stringify(v))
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
    const list = state[boxId]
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

  return { state, dropped, assignedCount, assign, remove, setForm, clearAll }
}
