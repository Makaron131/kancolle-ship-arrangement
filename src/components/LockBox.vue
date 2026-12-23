<script setup lang="ts">
import { computed, ref } from 'vue'
import type { BoxView } from '../lib/eventView'
import type { Form } from '../types'
import { groupUnitsByCategory, type Unit } from '../lib/units'
import { shipData } from '../generated/shipData'
import AppTooltip from './AppTooltip.vue'

const props = defineProps<{
  box: BoxView
  /** 该框里的 unit key */
  items: string[]
  units: Map<string, Unit>
  /** 该 unit 当前展示的形态 id（全局映射 / 默认形态） */
  formIdOf: (unit: string) => string | undefined
}>()

const emit = defineEmits<{
  dropCard: [card: string]
  remove: [card: string]
  form: [card: string, form: string]
}>()

const over = ref(false)

const CATEGORY_ORDER = shipData.categories.map((c) => c.name)

const groups = computed(() =>
  groupUnitsByCategory(props.items, props.units, (u) => formOf(u)?.category, CATEGORY_ORDER),
)

function onDrop(e: DragEvent) {
  over.value = false
  const card = e.dataTransfer?.getData('text/plain') ?? ''
  if (card) emit('dropCard', card)
}

function formOf(unitKey: string): Form | null {
  const u = props.units.get(unitKey)
  if (!u?.forms.length) return null
  const id = props.formIdOf(unitKey)
  return u.forms.find((f) => f.id === id) ?? u.forms[u.forms.length - 1]
}

/** 该关的编成提示：关卡号 + 关卡名 ｜ 推荐编成（编成类型） */
function hintOf(d: BoxView['details'][number]): string {
  const fleet = d.fleet ? ` ｜ ${d.fleet}` : ''
  const combined = d.combinedText ? `（${d.combinedText}）` : ''
  return `${d.label} ${d.name}${fleet}${combined}`.trim()
}

function labelOf(unitKey: string): string {
  return props.units.get(unitKey)?.label ?? unitKey
}
</script>

<template>
  <section
    class="lock-box"
    :class="{ over }"
    @dragover.prevent="over = true"
    @dragleave="over = false"
    @drop.prevent="onDrop"
  >
    <div class="lock-side">
      <span class="lock-label">{{ box.label }}</span>
      <span class="lock-maps">{{ box.maps.join(' · ') }}</span>
      <span class="lock-count">{{ items.length }}</span>
    </div>

    <div class="lock-body">
      <div class="lock-hints">
        <AppTooltip v-for="d in box.details" :key="d.label" class="lock-hint" :text="hintOf(d)" />
      </div>
      <div v-if="items.length" class="lock-groups">
        <div v-for="g in groups" :key="g.category" class="lock-group">
          <div v-if="g.category" class="lock-group-title">
            {{ g.category }}<span class="lock-group-count">{{ g.items.length }}</span>
          </div>
          <div class="lock-items">
            <div v-for="u in g.items" :key="u" class="lock-item">
              <img
                v-if="formOf(u)?.img"
                class="banner sm"
                :src="formOf(u)!.img!"
                :alt="labelOf(u)"
                width="160"
                height="40"
                loading="lazy"
              />
              <span class="lock-item-name">{{ labelOf(u) }}</span>
              <select
                v-if="(units.get(u)?.forms.length ?? 0) > 1"
                class="lock-form"
                :value="formOf(u)?.id"
                :aria-label="`${labelOf(u)} 的形态`"
                @change="emit('form', u, ($event.target as HTMLSelectElement).value)"
              >
                <option v-for="f in units.get(u)?.forms ?? []" :key="f.id" :value="f.id">
                  {{ f.name }}
                </option>
              </select>
              <button class="lock-x" :aria-label="`移除 ${labelOf(u)}`" @click="emit('remove', u)">
                ×
              </button>
            </div>
          </div>
        </div>
      </div>
      <div v-else class="lock-empty">把左边的船拖到这里</div>
    </div>
  </section>
</template>
