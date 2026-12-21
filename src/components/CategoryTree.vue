<script setup lang="ts">
import type { TreeCategory } from '../lib/tree'

defineProps<{ tree: TreeCategory[] }>()

function wikiUrl(page: string) {
  return 'https://zh.kcwiki.cn/wiki/' + encodeURIComponent(page)
}
</script>

<template>
  <div class="tree">
    <details v-for="cat in tree" :key="cat.name">
      <summary>{{ cat.name }}（{{ cat.total }}）</summary>
      <div v-for="s in cat.series" :key="s.name" class="series">
        <b>{{ s.name }}</b>
        <div v-for="k in s.classes" :key="k.name" class="class-line">
          <span class="tag">{{ k.name }}</span>
          <a
            v-for="f in k.forms"
            :key="f.id"
            class="ship"
            :href="wikiUrl(f.wikiPage)"
            :title="`${f.id} · ${f.category} · ${f.series} · ${f.class}`"
            target="_blank"
            rel="noreferrer"
            >{{ f.name }}</a
          >
        </div>
      </div>
    </details>
  </div>
</template>
