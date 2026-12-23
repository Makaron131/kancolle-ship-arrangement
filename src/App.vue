<script setup lang="ts">
import { defineAsyncComponent, ref, watch } from 'vue'
import LockView from './views/LockView.vue'
import AppMessage from './components/AppMessage.vue'

// 图鉴验证页只在本地 `pnpm dev` 可见，生产构建里连代码都不打进去
const isDev = import.meta.env.DEV
const CatalogView = isDev ? defineAsyncComponent(() => import('./views/CatalogView.vue')) : null

type Page = 'catalog' | 'lock'

const initial =
  isDev && new URLSearchParams(window.location.search).get('page') === 'catalog'
    ? 'catalog'
    : 'lock'
const page = ref<Page>(initial)

watch(page, (p) => {
  const url = new URL(window.location.href)
  if (p === 'catalog') url.searchParams.set('page', 'catalog')
  else url.searchParams.delete('page')
  window.history.replaceState(null, '', url)
})
</script>

<template>
  <div v-if="isDev" class="tabs">
    <button :class="{ on: page === 'catalog' }" @click="page = 'catalog'">图鉴验证</button>
    <button :class="{ on: page === 'lock' }" @click="page = 'lock'">锁船规划</button>
  </div>

  <CatalogView v-if="isDev && page === 'catalog'" />
  <LockView v-else />

  <AppMessage />
</template>
