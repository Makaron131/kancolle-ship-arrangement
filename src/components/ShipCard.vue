<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Card } from '../types'

const props = defineProps<{ card: Card; hits: number[]; active?: boolean }>()

const selected = ref(props.hits[0] ?? 0)

watch(
  () => props.hits,
  (h) => {
    selected.value = h[0] ?? 0
  },
)

const form = computed(() => props.card.forms[selected.value])
const wikiUrl = computed(
  () => 'https://zh.kcwiki.cn/wiki/' + encodeURIComponent(form.value.wikiPage),
)
const imgFailed = ref(false)
watch(form, () => (imgFailed.value = false))
</script>

<template>
  <div class="card" :class="{ active }">
    <div class="row">
      <img
        v-if="form.img && !imgFailed"
        class="banner"
        :src="form.img"
        :alt="form.name"
        width="160"
        height="40"
        loading="lazy"
        @error="imgFailed = true"
      />
      <div v-else class="noimg">{{ form.img ? '图片加载失败' : '无头像' }}</div>
      <div>
        <div class="name">{{ form.name }}</div>
        <div class="id">id {{ form.id }} · 图鉴号 {{ form.no }}</div>
      </div>
    </div>

    <div class="meta">
      <span class="tag">{{ form.category }}</span>
      <span class="tag">{{ form.series }}</span>
      <span class="tag">{{ form.class }}</span>
      <a :href="wikiUrl" target="_blank" rel="noreferrer">wiki</a>
      <span v-if="!form.img" class="warn">无 160×40 头像</span>
    </div>

    <select v-if="card.forms.length > 1" v-model.number="selected" aria-label="切换形态">
      <option v-for="(f, i) in card.forms" :key="f.id" :value="i">
        {{ f.name }} ({{ f.id }}) · {{ f.category }}
      </option>
    </select>
  </div>
</template>
