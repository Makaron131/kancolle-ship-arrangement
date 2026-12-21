<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import SearchBar from '../components/SearchBar.vue'
import SeriesClassFilter from '../components/SeriesClassFilter.vue'
import ShipTree from '../components/ShipTree.vue'
import LockBox from '../components/LockBox.vue'
import EmptyState from '../components/EmptyState.vue'
import { shipData } from '../generated/shipData'
import { lockEvents } from '../data/events'
import { useLockStore } from '../composables/useLockStore'
import { debounce } from '../lib/filter'
import { boxOfCard, compositeCards } from '../lib/lock'
import { buildShipTree } from '../lib/shipTree'

const event = lockEvents[0]
const cards = shipData.cards
const cardBy = new Map(cards.map((c) => [c.card, c]))
const store = useLockStore(event, cards)
const { state } = store

const boxLabel = new Map(event.boxes.map((b) => [b.id, b.label]))

// ---- 搜索（150ms 防抖）
const searchText = ref('')
const query = ref('')
const applyQuery = debounce((v: string) => (query.value = v), 150)

function onSearch(v: string) {
  searchText.value = v
  applyQuery(v)
}

// ---- 系别 / 型号 筛选
const series = ref('')
const cls = ref('')
const seriesOptions = [
  ...new Set(shipData.categories.flatMap((c) => c.classes.map((k) => k.series))),
]
const classOptions = [...new Set(shipData.categories.flatMap((c) => c.classes.map((k) => k.name)))]

const filtering = computed(() => !!query.value.trim() || !!series.value || !!cls.value)
const built = computed(() =>
  buildShipTree(shipData.categories, cards, {
    query: query.value,
    series: series.value,
    class: cls.value,
  }),
)

const treeRef = ref<InstanceType<typeof ShipTree> | null>(null)
const allExpanded = ref(false)
const confirming = ref(false)

function doClearAll() {
  store.clearAll()
  confirming.value = false
}
const headerRef = ref<HTMLElement | null>(null)
const barRef = ref<HTMLElement | null>(null)

// 工具栏高度写进 --bar-h，左列 sticky 的 top 跟着它对
function syncHeights() {
  const bar = barRef.value
  const header = headerRef.value
  if (!bar || !header) return
  const style = document.documentElement.style
  style.setProperty('--bar-h', bar.offsetHeight + 'px')
  style.setProperty('--top-h', bar.offsetHeight + header.offsetHeight + 'px')
}
let observer: ResizeObserver | undefined
onMounted(() => {
  syncHeights()
  observer = new ResizeObserver(syncHeights)
  if (barRef.value) observer.observe(barRef.value)
  if (headerRef.value) observer.observe(headerRef.value)
  window.addEventListener('resize', syncHeights)
})
onUnmounted(() => {
  observer?.disconnect()
  window.removeEventListener('resize', syncHeights)
})

function lockedLabel(card: string): string | null {
  const box = boxOfCard(state, card)
  return box ? (boxLabel.get(box) ?? box) : null
}

function onDropCard(boxId: string, card: string) {
  const form = cardBy.get(card)?.forms[0]
  if (form) store.assign(boxId, card, form.id)
}

const composites = computed(() =>
  event.composites.map((c) => ({
    id: c.id,
    label: c.label,
    maps: c.maps,
    cards: compositeCards(state, c.exclude),
    excluded: c.exclude.map((id) => boxLabel.get(id) ?? id),
  })),
)
</script>

<template>
  <header ref="headerRef">
    <h1>锁船规划 · {{ event.name }}</h1>
    <div class="sub">
      {{ event.boxes.length }} 段贴条 · 已分配 {{ store.assignedCount.value }} 艘 ·
      分配结果自动存本地浏览器<template v-if="store.dropped.value">
        · 已忽略 {{ store.dropped.value }} 条失效记录</template
      >
    </div>
  </header>

  <div ref="barRef" class="bar">
    <span class="count">列表 {{ built.matched }} / {{ cards.length }} 艘</span>
    <template v-if="!confirming">
      <button class="btn" @click="confirming = true">清空全部</button>
    </template>
    <template v-else>
      <span class="confirm-text">确定清空 {{ store.assignedCount.value }} 艘船的分配？</span>
      <button class="btn danger" @click="doClearAll">确认清空</button>
      <button class="btn" @click="confirming = false">取消</button>
    </template>
  </div>

  <main class="lock-layout">
    <section class="lock-list">
      <div class="lock-list-head">
        <SearchBar :model-value="searchText" @update:model-value="onSearch" />
        <div class="lock-list-tools">
          <SeriesClassFilter
            :series="series"
            :cls="cls"
            :series-options="seriesOptions"
            :class-options="classOptions"
            @update:series="series = $event"
            @update:cls="cls = $event"
          />
          <button class="btn" @click="treeRef?.toggleAll()">
            {{ allExpanded ? '全部收起' : '全部展开' }}
          </button>
        </div>
      </div>
      <div class="lock-list-body">
        <ShipTree
          ref="treeRef"
          :tree="built.tree"
          :locked-label="lockedLabel"
          :filtering="filtering"
          @all-expanded-change="allExpanded = $event"
        />
        <EmptyState v-if="!built.tree.length" />
      </div>
    </section>

    <section class="lock-boards">
      <div class="lock-board">
        <LockBox
          v-for="box in event.boxes"
          :key="box.id"
          :box="box"
          :items="state[box.id]"
          :cards="cardBy"
          @drop-card="(card) => onDropCard(box.id, card)"
          @remove="(card) => store.remove(box.id, card)"
          @form="(card, form) => store.setForm(box.id, card, form)"
        />
      </div>

      <div v-for="c in composites" :key="c.id" class="lock-composite">
        <div class="lock-side">
          <span class="lock-label">{{ c.label }}</span>
          <span class="lock-maps">{{ c.maps.join(' · ') }}</span>
          <span class="lock-count">{{ c.cards.length }}</span>
        </div>
        <div class="lock-body">
          <div class="lock-chips">
            <span v-for="name in c.cards" :key="name" class="chip">{{ name }}</span>
            <span v-if="!c.cards.length" class="muted">还没有贴条，没有可用船</span>
          </div>
          <div class="lock-note">可用 = 全部已贴条船 − {{ c.excluded.join('、') }} 的船</div>
        </div>
      </div>
    </section>
  </main>
</template>
