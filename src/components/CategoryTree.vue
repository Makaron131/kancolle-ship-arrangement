<script setup lang="ts">
import type { TreeCategory } from '../lib/tree'

defineProps<{ tree: TreeCategory[] }>()
</script>

<template>
  <div class="tree">
    <details v-for="cat in tree" :key="cat.name">
      <summary>{{ cat.name }}（{{ cat.total }}）</summary>
      <div v-for="s in cat.series" :key="s.name" class="series">
        <b>{{ s.name }}</b>
        <div v-for="k in s.classes" :key="k.name" class="class-line">
          <span class="tag">{{ k.name }}</span>
          <span
            v-for="f in k.forms"
            :key="f.id"
            class="ship"
            :title="`${f.id} · ${f.category} · ${f.series} · ${f.class}`"
            >{{ f.name }}</span
          >
        </div>
      </div>
    </details>
  </div>
</template>
