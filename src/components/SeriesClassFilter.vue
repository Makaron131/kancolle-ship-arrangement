<script setup lang="ts">
defineProps<{
  series: string
  cls: string
  seriesOptions: string[]
  classOptions: string[]
}>()

const emit = defineEmits<{ 'update:series': [value: string]; 'update:cls': [value: string] }>()
</script>

<template>
  <div class="filter-field">
    <select
      :value="series"
      :class="{ 'is-set': !!series }"
      aria-label="按系别筛选"
      @change="emit('update:series', ($event.target as HTMLSelectElement).value)"
    >
      <option value="">全部系别</option>
      <option v-for="s in seriesOptions" :key="s" :value="s">{{ s }}</option>
    </select>
    <button
      v-if="series"
      class="filter-clear"
      aria-label="清除系别筛选"
      @click="emit('update:series', '')"
    >
      ×
    </button>
  </div>

  <div class="filter-field">
    <select
      :value="cls"
      :class="{ 'is-set': !!cls }"
      aria-label="按型号筛选"
      @change="emit('update:cls', ($event.target as HTMLSelectElement).value)"
    >
      <option value="">全部型号</option>
      <option v-for="k in classOptions" :key="k" :value="k">{{ k }}</option>
    </select>
    <button
      v-if="cls"
      class="filter-clear"
      aria-label="清除型号筛选"
      @click="emit('update:cls', '')"
    >
      ×
    </button>
  </div>
</template>
