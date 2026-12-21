<script setup lang="ts">
import { ref, watch } from 'vue'
import CatalogView from './views/CatalogView.vue'
import LockView from './views/LockView.vue'

type Page = 'catalog' | 'lock'

const initial =
  new URLSearchParams(window.location.search).get('page') === 'lock' ? 'lock' : 'catalog'
const page = ref<Page>(initial)

watch(page, (p) => {
  const url = new URL(window.location.href)
  if (p === 'lock') url.searchParams.set('page', 'lock')
  else url.searchParams.delete('page')
  window.history.replaceState(null, '', url)
})
</script>

<template>
  <div class="tabs">
    <button :class="{ on: page === 'catalog' }" @click="page = 'catalog'">图鉴验证</button>
    <button :class="{ on: page === 'lock' }" @click="page = 'lock'">锁船规划</button>
  </div>

  <CatalogView v-if="page === 'catalog'" />
  <LockView v-else />
</template>
