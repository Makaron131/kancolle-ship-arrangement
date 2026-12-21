<script setup lang="ts">
import { ref } from 'vue'
import type { BoxView } from '../lib/eventView'
import type { Assignment } from '../lib/lock'
import type { Card } from '../types'

const props = defineProps<{
  box: BoxView
  items: Assignment[]
  cards: Map<string, Card>
}>()

const emit = defineEmits<{
  dropCard: [card: string]
  remove: [card: string]
  form: [card: string, form: string]
}>()

const over = ref(false)

function onDrop(e: DragEvent) {
  over.value = false
  const card = e.dataTransfer?.getData('text/plain') ?? ''
  if (card) emit('dropCard', card)
}

function formOf(a: Assignment) {
  const card = props.cards.get(a.card)
  if (!card) return null
  return card.forms.find((f) => f.id === a.form) ?? card.forms[0]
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
        <span v-for="d in box.details" :key="d.label" class="lock-hint">
          {{ d.label }} {{ d.name }}<template v-if="d.fleet"> ｜ {{ d.fleet }}</template
          ><template v-if="d.combinedText">（{{ d.combinedText }}）</template>
        </span>
      </div>
      <div v-if="items.length" class="lock-items">
        <div v-for="a in items" :key="a.card" class="lock-item">
          <img
            v-if="formOf(a)?.img"
            class="banner sm"
            :src="formOf(a)!.img!"
            :alt="a.card"
            width="160"
            height="40"
            loading="lazy"
          />
          <span class="lock-item-name">{{ a.card }}</span>
          <select
            v-if="(cards.get(a.card)?.forms.length ?? 0) > 1"
            class="lock-form"
            :value="a.form"
            :aria-label="`${a.card} 的形态`"
            @change="emit('form', a.card, ($event.target as HTMLSelectElement).value)"
          >
            <option v-for="f in cards.get(a.card)?.forms ?? []" :key="f.id" :value="f.id">
              {{ f.name }}
            </option>
          </select>
          <button class="lock-x" :aria-label="`移除 ${a.card}`" @click="emit('remove', a.card)">
            ×
          </button>
        </div>
      </div>
      <div v-else class="lock-empty">把左边的船拖到这里</div>
    </div>
  </section>
</template>
