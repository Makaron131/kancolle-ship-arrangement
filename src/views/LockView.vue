<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import SearchBar from '../components/SearchBar.vue'
import FilterBar from '../components/FilterBar.vue'
import LockBox from '../components/LockBox.vue'
import EmptyState from '../components/EmptyState.vue'
import { shipData } from '../generated/shipData'
import { lockEvents } from '../data/events'
import { useLockStore } from '../composables/useLockStore'
import { EMPTY_FILTER, debounce, filterCards } from '../lib/filter'
import { boxOfCard, compositeCards } from '../lib/lock'
import type { FilterState } from '../types'

const event = lockEvents[0]
const cards = shipData.cards
const cardBy = new Map(cards.map((c) => [c.card, c]))
const store = useLockStore(event, cards)
const { state } = store

const boxLabel = new Map(event.boxes.map((b) => [b.id, b.label]))

// ---- 搜索 / 筛选（复用图鉴页那套）
const filters = reactive<FilterState>({ ...EMPTY_FILTER })
const searchText = ref('')
const applyText = debounce((v: string) => (filters.text = v), 150)

function onSearch(v: string) {
  searchText.value = v
  applyText(v)
}

const hideAssigned = ref(false)

const rows = computed(() => {
  const hits = filterCards(cards, filters)
  if (!hideAssigned.value) return hits
  return hits.filter((h) => !boxOfCard(state, h.card.card))
})

const categoryNames = shipData.categories.map((c) => c.name)
const seriesNames = [...new Set(shipData.categories.flatMap((c) => c.classes.map((k) => k.series)))]
const classNames = [...new Set(shipData.categories.flatMap((c) => c.classes.map((k) => k.name)))]

// ---- 拖拽
function onDragStart(e: DragEvent, card: string) {
  e.dataTransfer?.setData('text/plain', card)
  if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'
}

function onDropCard(boxId: string, card: string) {
  const form = cardBy.get(card)?.forms[0]
  if (form) store.assign(boxId, card, form.id)
}

// ---- E7 这类组合关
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
  <header>
    <h1>锁船规划 · {{ event.name }}</h1>
    <div class="sub">
      {{ event.boxes.length }} 段贴条 · 已分配 {{ store.assignedCount.value }} 艘 ·
      分配结果自动存本地浏览器<template v-if="store.dropped.value">
        · 已忽略 {{ store.dropped.value }} 条失效记录</template
      >
    </div>
  </header>

  <div class="bar">
    <SearchBar :model-value="searchText" @update:model-value="onSearch" />
    <FilterBar
      :model-value="filters"
      :categories="categoryNames"
      :series="seriesNames"
      :classes="classNames"
      @update:model-value="Object.assign(filters, $event)"
    />
    <label class="chk">
      <input v-model="hideAssigned" type="checkbox" />
      只看未分配
    </label>
    <button class="btn" @click="store.clearAll()">清空全部</button>
    <span class="count">列表 {{ rows.length }} / {{ cards.length }} 艘</span>
  </div>

  <main class="lock-layout">
    <section class="lock-list">
      <div
        v-for="hit in rows"
        :key="hit.card.card"
        class="ship-row"
        :draggable="!boxOfCard(state, hit.card.card)"
        :class="{ locked: !!boxOfCard(state, hit.card.card) }"
        @dragstart="onDragStart($event, hit.card.card)"
      >
        <img
          v-if="hit.card.forms[0].img"
          class="banner sm"
          :src="hit.card.forms[0].img!"
          :alt="hit.card.card"
          width="160"
          height="40"
          loading="lazy"
        />
        <div v-else class="noimg sm">无头像</div>
        <span class="ship-row-name">{{ hit.card.card }}</span>
        <span v-if="boxOfCard(state, hit.card.card)" class="tag">
          {{ boxLabel.get(boxOfCard(state, hit.card.card)!) }}
        </span>
        <span v-else class="muted">{{ hit.card.forms.length }} 形态</span>
      </div>
      <EmptyState v-if="!rows.length" />
    </section>

    <section class="lock-boards">
      <div class="lock-boxes">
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
        <header class="lock-head">
          <span class="lock-label">{{ c.label }}</span>
          <span class="lock-maps"
            >{{ c.maps.join(' / ') }} ｜ 不能用 {{ c.excluded.join('、') }} 的船</span
          >
          <span class="lock-count">{{ c.cards.length }}</span>
        </header>
        <div class="lock-chips">
          <span v-for="name in c.cards" :key="name" class="chip">{{ name }}</span>
          <span v-if="!c.cards.length" class="muted">还没有贴条，没有可用船</span>
        </div>
      </div>
    </section>
  </main>
</template>
