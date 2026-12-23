<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import SearchBar from '../components/SearchBar.vue'
import AppSelect from '../components/AppSelect.vue'
import ShipTree from '../components/ShipTree.vue'
import LockBox from '../components/LockBox.vue'
import EmptyState from '../components/EmptyState.vue'
import AppConfirm from '../components/AppConfirm.vue'
import { shipData } from '../generated/shipData'
import { findEvent, lockEvents, type LockEvent } from '../data/events'
import { useLockStore } from '../composables/useLockStore'
import { debounce } from '../lib/filter'
import { boxOfUnit, compositeUnits } from '../lib/lock'
import { buildUnits, countUnitsByCategory } from '../lib/units'
import { boxesOf, excludesOf, freesOf, mapRowsOf } from '../lib/eventView'
import { buildShipTree } from '../lib/shipTree'
import { toPng } from 'html-to-image'
import { message } from '../composables/useMessage'

const LAST_EVENT_KEY = 'kc.lock.lastEvent'

const cards = shipData.cards
const units = buildUnits(cards)
const unitBy = new Map(units.map((u) => [u.key, u]))

/** 选中顺序：querystring > 上次选择（localStorage） > 最新活动 */
function initialEvent(): LockEvent {
  const fromUrl = new URLSearchParams(window.location.search).get('event')
  if (fromUrl) return findEvent(fromUrl)
  const saved = localStorage.getItem(LAST_EVENT_KEY)
  if (saved && lockEvents.some((e) => e.id === saved)) return findEvent(saved)
  return lockEvents[lockEvents.length - 1]
}

const store = useLockStore(units, initialEvent())
const { state } = store
const event = store.event

function selectEvent(id: string) {
  store.event.value = findEvent(id)
  localStorage.setItem(LAST_EVENT_KEY, id)
  const url = new URL(window.location.href)
  url.searchParams.set('event', id)
  window.history.replaceState(null, '', url)
}

// ---- 导出图片：把锁船区渲染成 PNG 写进剪贴板
const boardsRef = ref<HTMLElement | null>(null)
const sharing = ref(false)
const shareImage = ref('')

const shareFileName = computed(() =>
  `${event.value.time ?? event.value.id}-锁船.png`.replace(/\s+/g, ''),
)

/** 在屏幕外拼一份横向版式的副本出图（一框一列），页面上不动任何东西 */
async function renderShareImage(el: HTMLElement): Promise<string> {
  const holder = document.createElement('div')
  holder.className = 'share-shot'

  const title = document.createElement('div')
  title.className = 'share-title'
  title.textContent = eventLabel.value

  const clone = el.cloneNode(true) as HTMLElement
  // 导出图里不放控件：形态下拉换成文本，移除按钮去掉
  const origSelects = [...el.querySelectorAll<HTMLSelectElement>('select.lock-form')]
  clone.querySelectorAll('select.lock-form').forEach((sel, i) => {
    const text = document.createElement('span')
    text.className = 'lock-form-text'
    text.textContent = origSelects[i]?.selectedOptions[0]?.textContent?.trim() ?? ''
    sel.replaceWith(text)
  })
  clone.querySelectorAll('.lock-x').forEach((btn) => btn.remove())
  const board = clone.querySelector<HTMLElement>('.lock-board')
  const boxCount = board?.children.length ?? 0
  const COL = 360
  if (board && boxCount > 0) {
    board.classList.add('shot-columns')
    board.style.gridTemplateColumns = `repeat(${boxCount}, ${COL}px)`
  }
  holder.style.width =
    boxCount > 0
      ? `${boxCount * COL + (boxCount - 1) * 12 + 32}px`
      : `${el.getBoundingClientRect().width}px`

  const stats = document.createElement('div')
  stats.className = 'share-stats'
  for (const c of catCounts.value) {
    const chip = document.createElement('span')
    chip.className = 'bar-cat'
    chip.textContent = `${c.category} ${c.count}`
    stats.append(chip)
  }

  holder.append(title, clone)
  if (catCounts.value.length) holder.append(stats)
  document.body.append(holder)
  try {
    return await toPng(holder, { pixelRatio: 2, backgroundColor: '#ffffff' })
  } finally {
    holder.remove()
  }
}

async function share() {
  const el = boardsRef.value
  if (!el || sharing.value || !store.assignedCount.value) return
  sharing.value = true
  try {
    const url = await renderShareImage(el)
    const blob = await (await fetch(url)).blob()
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      message('已复制锁船信息为图片，可粘贴使用', 'success')
    } catch {
      // 浏览器不支持剪贴板图片或被拒绝：改成预览 + 手动下载
      shareImage.value = url
    }
  } catch {
    message('生成导出图片失败', 'error')
  } finally {
    sharing.value = false
  }
}

const boxes = computed(() => boxesOf(event.value))
const mapRows = computed(() => mapRowsOf(event.value))
const boxLabel = computed(() => new Map(boxes.value.map((b) => [b.id, b.label])))

// ---- 搜索（150ms 防抖）
const searchText = ref('')
const query = ref('')
const applyQuery = debounce((v: string) => (query.value = v), 150)

function onSearch(v: string) {
  searchText.value = v
  applyQuery(v)
}

// ---- 类别 / 系别 / 型号 筛选
const category = ref('')
const series = ref('')
const cls = ref('')
const toOptions = (allLabel: string, values: string[]) => [
  { value: '', label: allLabel },
  ...values.map((v) => ({ value: v, label: v })),
]
const categoryOptions = toOptions(
  '全部类别',
  shipData.categories.map((c) => c.name),
)
const seriesOptions = toOptions('全部系别', [
  ...new Set(shipData.categories.flatMap((c) => c.classes.map((k) => k.series))),
])
const classOptions = toOptions('全部型号', [
  ...new Set(shipData.categories.flatMap((c) => c.classes.map((k) => k.name))),
])
const eventOptions = lockEvents.map((e) => ({
  value: e.id,
  label: e.time ? `${e.time} ${e.name}` : e.name,
}))
/** 活动名的统一展示形式：带时间 */
const eventLabel = computed(
  () => eventOptions.find((o) => o.value === event.value.id)?.label ?? event.value.name,
)

const filtering = computed(
  () => !!query.value.trim() || !!category.value || !!series.value || !!cls.value,
)
const built = computed(() =>
  buildShipTree(
    shipData.categories,
    units,
    {
      query: query.value,
      series: series.value,
      class: cls.value,
      category: category.value,
    },
    (unit) => store.defaultForm(unit),
  ),
)

const treeRef = ref<InstanceType<typeof ShipTree> | null>(null)
const listBodyRef = ref<HTMLElement | null>(null)
const confirming = ref(false)
const showMaps = ref(true)

function doClearAll() {
  store.clearAll()
  confirming.value = false
}

/**
 * 让列表正好露出「N 整行 + 半行」：能滚动时把滚动区高度按行高裁到半行，
 * 不依赖固定 px，视口/页头高度怎么变都能提示“下面还有”。
 */
function tunePartialRow() {
  const body = listBodyRef.value
  if (!body) return
  body.style.maxHeight = ''
  const row = body.querySelector<HTMLElement>('.tnode')
  if (!row) return
  if (body.scrollHeight <= body.clientHeight) return
  const rowH = row.getBoundingClientRect().height
  const pad = 12 // 上下各 6px
  const n = Math.floor((body.clientHeight - pad) / rowH)
  // 上内边距 6 + n 整行 + 半行，露出正好半行
  body.style.maxHeight = 6 + n * rowH + rowH / 2 + 'px'
}

function lockedLabel(unit: string): string | null {
  const box = boxOfUnit(state, unit)
  return box ? (boxLabel.value.get(box) ?? box) : null
}

function onDropCard(boxId: string, unit: string) {
  store.assign(boxId, unit)
}

watch(built, () => nextTick(tunePartialRow), { flush: 'post' })

/** 锁船区里已分配的各类船汇总（按当前形态的类别） */
const catCounts = computed(() => {
  const keys = Object.values(state).flat()
  return countUnitsByCategory(
    keys,
    (u) => {
      const unit = unitBy.get(u)
      const formId = store.defaultForm(u)
      return (unit?.forms.find((f) => f.id === formId) ?? unit?.forms[unit.forms.length - 1])
        ?.category
    },
    shipData.categories.map((c) => c.name),
  )
})

const composites = computed(() =>
  excludesOf(event.value).map((c) => ({
    ...c,
    cards: compositeUnits(state, c.exclude).map((u) => unitBy.get(u)?.label ?? u),
  })),
)
const frees = computed(() => freesOf(event.value))

// ---- 头部高度写进 CSS 变量，左侧 sticky 的 top 跟着它
const headerRef = ref<HTMLElement | null>(null)
const barRef = ref<HTMLElement | null>(null)

function syncHeights() {
  const bar = barRef.value
  const header = headerRef.value
  if (!bar || !header) return
  const style = document.documentElement.style
  style.setProperty('--bar-h', bar.offsetHeight + 'px')
  style.setProperty('--top-h', bar.offsetHeight + header.offsetHeight + 'px')
}
let observer: ResizeObserver | undefined
function relayout() {
  syncHeights()
  tunePartialRow()
}

onMounted(() => {
  relayout()
  observer = new ResizeObserver(relayout)
  if (barRef.value) observer.observe(barRef.value)
  if (headerRef.value) observer.observe(headerRef.value)
  window.addEventListener('resize', relayout)
})
onUnmounted(() => {
  observer?.disconnect()
  window.removeEventListener('resize', relayout)
})
</script>

<template>
  <header ref="headerRef">
    <h1>锁船规划</h1>
    <div class="sub">
      {{ eventLabel }} · {{ boxes.length }} 段贴条 · 已分配 {{ store.assignedCount.value }} 艘 ·
      分配结果自动存本地浏览器<template v-if="store.dropped.value">
        · 已忽略 {{ store.dropped.value }} 条失效记录</template
      >
    </div>
  </header>

  <table v-if="showMaps" class="map-table">
    <thead>
      <tr>
        <th>关卡</th>
        <th>关卡名</th>
        <th>推荐编成</th>
        <th>带路</th>
        <th>反潜</th>
        <th>编成</th>
        <th>锁船</th>
        <th>难度</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="m in mapRows" :key="m.label">
        <td>{{ m.label }}</td>
        <td>{{ m.name || '—' }}</td>
        <td>
          {{ m.fleet || '—' }}
          <div v-if="m.fleetNote" class="map-note">{{ m.fleetNote }}</div>
        </td>
        <td>{{ m.route || '—' }}</td>
        <td>{{ m.aswText || '—' }}</td>
        <td>{{ m.combinedText || '—' }}</td>
        <td>{{ m.lockText }}</td>
        <td>{{ m.difficulty || '—' }}</td>
      </tr>
    </tbody>
  </table>

  <div ref="barRef" class="bar">
    <span class="event-pick">
      <span class="event-pick-label">活动</span>
      <AppSelect
        size="lg"
        :model-value="event.id"
        :options="eventOptions"
        label="选择活动"
        @update:model-value="selectEvent"
      />
    </span>
    <button class="btn" @click="showMaps = !showMaps">
      {{ showMaps ? '收起关卡一览' : '关卡一览' }}
    </button>
    <span class="bar-right">
      <button
        class="btn"
        :disabled="sharing || !store.assignedCount.value"
        :aria-busy="sharing"
        @click="share"
      >
        <span v-if="sharing" class="spinner" aria-hidden="true"></span>导出图片
      </button>
      <button class="btn" @click="confirming = true">清空全部</button>
    </span>
  </div>

  <div v-if="catCounts.length" class="cat-stats">
    <span v-for="c in catCounts" :key="c.category" class="bar-cat"
      >{{ c.category }} {{ c.count }}</span
    >
  </div>

  <main class="lock-layout">
    <section class="lock-list">
      <div class="lock-list-head">
        <SearchBar :model-value="searchText" @update:model-value="onSearch" />
        <div class="lock-list-tools">
          <AppSelect
            :model-value="category"
            :options="categoryOptions"
            label="按类别筛选"
            clearable
            clear-label="清除类别筛选"
            @update:model-value="category = $event"
          />
          <AppSelect
            :model-value="series"
            :options="seriesOptions"
            label="按系别筛选"
            clearable
            clear-label="清除系别筛选"
            @update:model-value="series = $event"
          />
          <AppSelect
            :model-value="cls"
            :options="classOptions"
            label="按型号筛选"
            clearable
            clear-label="清除型号筛选"
            @update:model-value="cls = $event"
          />
          <button class="btn" @click="treeRef?.collapseAll()">全部折叠</button>
        </div>
      </div>
      <div ref="listBodyRef" class="lock-list-body">
        <ShipTree
          ref="treeRef"
          :tree="built.tree"
          :locked-label="lockedLabel"
          :filtering="filtering"
        />
        <EmptyState v-if="!built.tree.length" />
      </div>
    </section>

    <section ref="boardsRef" class="lock-boards">
      <div class="lock-board">
        <LockBox
          v-for="box in boxes"
          :key="box.id"
          :box="box"
          :items="state[box.id] ?? []"
          :units="unitBy"
          :form-id-of="store.defaultForm"
          @drop-card="(unit) => onDropCard(box.id, unit)"
          @remove="(unit) => store.remove(box.id, unit)"
          @form="(unit, form) => store.setForm(unit, form)"
        />
      </div>

      <div v-if="!boxes.length" class="lock-composite">
        <div class="lock-body">
          <div class="lock-note">本活动没有锁船机制：所有船都可以出击任意关卡。</div>
        </div>
      </div>

      <div v-for="c in composites" :key="c.label" class="lock-composite">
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
          <div class="lock-note">可用 = 全部已贴条船 − {{ c.excludedLabels.join('、') }} 的船</div>
        </div>
      </div>

      <div v-for="f in boxes.length ? frees : []" :key="f.label" class="lock-composite">
        <div class="lock-side">
          <span class="lock-label">{{ f.label }}</span>
          <span class="lock-maps">{{ f.maps.join(' · ') }}</span>
          <span class="lock-count">{{ cards.length }}</span>
        </div>
        <div class="lock-body">
          <div class="lock-note">不锁船：所有船都可以上（{{ cards.length }} 艘）</div>
        </div>
      </div>
    </section>
  </main>

  <AppConfirm
    :open="confirming"
    title="清空全部"
    :message="`确定清空 ${store.assignedCount.value} 艘船的分配？`"
    confirm-text="确认清空"
    @confirm="doClearAll"
    @cancel="confirming = false"
  />

  <div v-if="shareImage" class="share-modal" @click.self="shareImage = ''">
    <div class="share-modal-box">
      <img :src="shareImage" alt="锁船分享图片" />
      <div class="share-modal-actions">
        <a class="btn" :href="shareImage" :download="shareFileName">下载 PNG</a>
        <button class="btn" @click="shareImage = ''">关闭</button>
      </div>
    </div>
  </div>
</template>
