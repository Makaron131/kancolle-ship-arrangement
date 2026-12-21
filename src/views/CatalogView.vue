<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import StatsBar from '../components/StatsBar.vue'
import SearchBar from '../components/SearchBar.vue'
import FilterBar from '../components/FilterBar.vue'
import ShipCard from '../components/ShipCard.vue'
import CategoryTree from '../components/CategoryTree.vue'
import EmptyState from '../components/EmptyState.vue'
import { shipData } from '../generated/shipData'
import { EMPTY_FILTER, debounce, filterCards } from '../lib/filter'
import { buildTree } from '../lib/tree'
import { readUrlState, writeUrlState } from '../lib/urlState'
import type { FilterState, ViewMode } from '../types'

// ---- 状态（初始值来自 URL，刷新/分享链接可还原）
const url = readUrlState()
const filters = reactive<FilterState>({
  ...EMPTY_FILTER,
  text: url.text ?? '',
  category: url.category ?? '',
  series: url.series ?? '',
  cls: url.cls ?? '',
})
const view = ref<ViewMode>(url.view ?? 'cards')
const searchText = ref(filters.text)
const searchRef = ref<InstanceType<typeof SearchBar> | null>(null)
const activeIndex = ref(-1)

const applyText = debounce((v: string) => {
  filters.text = v
}, 150)

function onSearch(v: string) {
  searchText.value = v
  applyText(v)
}

function onFilter(next: FilterState) {
  Object.assign(filters, next)
}

// ---- 派生数据
const hits = computed(() => filterCards(shipData.cards, filters))
const hitFormCount = computed(() => hits.value.reduce((n, h) => n + h.hits.length, 0))
const keepIds = computed(
  () => new Set(hits.value.flatMap((h) => h.hits.map((i) => h.card.forms[i].id))),
)
const tree = computed(() => buildTree(shipData.categories, shipData.cards, keepIds.value))

const categoryNames = shipData.categories.map((c) => c.name)
const seriesNames = [...new Set(shipData.categories.flatMap((c) => c.classes.map((k) => k.series)))]
const classNames = [...new Set(shipData.categories.flatMap((c) => c.classes.map((k) => k.name)))]

const countText = computed(() =>
  view.value === 'cards'
    ? `匹配 ${hits.value.length} 张卡 / ${hitFormCount.value} 个形态（共 ${shipData.stats.cards} 卡 / ${shipData.stats.forms} 形态）`
    : `树视图：${tree.value.length} 个类别 / ${hitFormCount.value} 个形态`,
)

// ---- 状态 -> URL
watch([filters, view], () => writeUrlState({ ...filters, view: view.value }), { deep: true })

// ---- 键盘：/ 聚焦搜索，Esc 清空，↑↓ 跨卡片移动
function onKey(e: KeyboardEvent) {
  const tag = (e.target as HTMLElement | null)?.tagName ?? ''
  const typing = tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA'
  if (e.key === '/' && !typing) {
    e.preventDefault()
    searchRef.value?.focus()
  } else if (e.key === 'Escape') {
    if (searchText.value || filters.text) onSearch('')
  } else if (!typing && view.value === 'cards' && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    const n = hits.value.length
    if (!n) return
    e.preventDefault()
    let i = activeIndex.value + (e.key === 'ArrowDown' ? 1 : -1)
    i = Math.max(0, Math.min(n - 1, i))
    activeIndex.value = i
    nextTick(() => document.getElementById('card-' + i)?.scrollIntoView({ block: 'nearest' }))
  }
}

watch(hits, () => (activeIndex.value = -1))

onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <StatsBar :data="shipData" />

  <div class="bar">
    <SearchBar ref="searchRef" :model-value="searchText" @update:model-value="onSearch" />
    <FilterBar
      :model-value="filters"
      :categories="categoryNames"
      :series="seriesNames"
      :classes="classNames"
      @update:model-value="onFilter"
    />
    <div class="seg">
      <button :class="{ on: view === 'cards' }" @click="view = 'cards'">卡片</button>
      <button :class="{ on: view === 'tree' }" @click="view = 'tree'">类别树</button>
    </div>
    <span class="count">{{ countText }}</span>
  </div>

  <main>
    <template v-if="view === 'cards'">
      <div v-if="hits.length" class="cards">
        <ShipCard
          v-for="(hit, i) in hits"
          :id="'card-' + i"
          :key="hit.card.card"
          :card="hit.card"
          :hits="hit.hits"
          :active="i === activeIndex"
        />
      </div>
      <EmptyState v-else />
    </template>
    <template v-else>
      <CategoryTree v-if="tree.length" :tree="tree" />
      <EmptyState v-else />
    </template>
  </main>
</template>
