<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { TreeCategory, TreeShip } from '../lib/shipTree'

const props = defineProps<{
  tree: TreeCategory[]
  /** 已贴条返回框标题，未贴条返回 null */
  lockedLabel: (card: string) => string | null
  /** 是否有筛选生效：生效时自动展开命中的类别 */
  filtering: boolean
}>()

type Row =
  | { key: string; kind: 'cat'; label: string; count: number; open: boolean; ship?: undefined }
  | { key: string; kind: 'ship'; label: string; count: number; open: boolean; ship: TreeShip }

const expanded = ref<Set<string>>(new Set())
const focusIndex = ref(-1)
const listRef = ref<HTMLElement | null>(null)

const emit = defineEmits<{ allExpandedChange: [value: boolean] }>()

const catKeys = computed(() => props.tree.map((c) => c.name))
const allExpanded = computed(
  () => props.tree.length > 0 && props.tree.every((c) => expanded.value.has(c.name)),
)
watch(allExpanded, (v) => emit('allExpandedChange', v), { immediate: true })

watch(
  [() => props.filtering, () => props.tree],
  () => {
    // 有筛选生效时自动展开命中类别；否则默认全部折叠
    expanded.value = new Set(props.filtering ? catKeys.value : [])
  },
  { immediate: true },
)

const rows = computed<Row[]>(() => {
  const out: Row[] = []
  for (const c of props.tree) {
    const open = expanded.value.has(c.name)
    out.push({ key: `c|${c.name}`, kind: 'cat', label: c.name, count: c.count, open })
    if (!open) continue
    for (const ship of c.ships) {
      out.push({
        key: `s|${c.name}|${ship.card.card}`,
        kind: 'ship',
        label: ship.card.card,
        count: 0,
        open: false,
        ship,
      })
    }
  }
  return out
})

function toggle(row: Row) {
  if (row.kind !== 'cat') return
  const next = new Set(expanded.value)
  if (next.has(row.label)) next.delete(row.label)
  else next.add(row.label)
  expanded.value = next
}

function expandAll() {
  expanded.value = new Set(catKeys.value)
}
function collapseAll() {
  expanded.value = new Set()
}
function toggleAll() {
  expanded.value = new Set(allExpanded.value ? [] : catKeys.value)
}
defineExpose({ expandAll, collapseAll, toggleAll })

function onDragStart(e: DragEvent, ship: TreeShip) {
  e.dataTransfer?.setData('text/plain', ship.card.card)
  if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'
}

function focusRow(i: number) {
  focusIndex.value = i
  nextTick(() => {
    listRef.value?.querySelector<HTMLElement>('.tnode.focus')?.scrollIntoView({ block: 'nearest' })
  })
}

function onKeydown(e: KeyboardEvent) {
  const list = rows.value
  if (!list.length) return
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    focusRow(Math.min(list.length - 1, focusIndex.value + 1))
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    focusRow(Math.max(0, focusIndex.value - 1))
  } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault()
    const row = list[focusIndex.value]
    if (!row || row.kind !== 'cat') return
    const wantOpen = e.key === 'ArrowRight'
    if (row.open !== wantOpen) toggle(row)
  }
}
</script>

<template>
  <div
    ref="listRef"
    class="ship-tree"
    role="tree"
    tabindex="0"
    aria-label="舰娘树"
    @keydown="onKeydown"
  >
    <div
      v-for="(row, i) in rows"
      :key="row.key"
      class="tnode"
      :class="[
        row.kind,
        { focus: i === focusIndex },
        { locked: row.kind === 'ship' && !!lockedLabel(row.label) },
      ]"
      :role="'treeitem'"
      :aria-expanded="row.kind === 'cat' ? row.open : undefined"
      :draggable="row.kind === 'ship' && !lockedLabel(row.label)"
      @click="toggle(row)"
      @dragstart="row.ship && onDragStart($event, row.ship)"
    >
      <span v-if="row.kind === 'cat'" class="tnode-caret">{{ row.open ? '▾' : '▸' }}</span>

      <template v-if="row.kind === 'ship' && row.ship">
        <img
          v-if="row.ship.form.img"
          class="banner sm"
          :src="row.ship.form.img!"
          :alt="row.label"
          width="160"
          height="40"
          loading="lazy"
        />
        <div v-else class="noimg sm">无头像</div>
        <span class="tnode-label">{{ row.label }}</span>
        <span class="tnode-meta">{{ row.ship.class }} · {{ row.ship.series }}</span>
        <span v-if="lockedLabel(row.label)" class="tag">{{ lockedLabel(row.label) }}</span>
      </template>
      <template v-else>
        <span class="tnode-label">{{ row.label }}</span>
        <span class="tnode-count">{{ row.count }}</span>
      </template>
    </div>
  </div>
</template>
