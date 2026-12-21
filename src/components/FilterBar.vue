<script setup lang="ts">
import type { FilterState } from '../types'

defineProps<{
  modelValue: FilterState
  categories: string[]
  series: string[]
  classes: string[]
}>()

const emit = defineEmits<{ 'update:modelValue': [value: FilterState] }>()

function patch(key: keyof FilterState, value: string, cur: FilterState) {
  emit('update:modelValue', { ...cur, [key]: value })
}
</script>

<template>
  <select
    :value="modelValue.category"
    aria-label="按类别筛选"
    @change="patch('category', ($event.target as HTMLSelectElement).value, modelValue)"
  >
    <option value="">全部类别</option>
    <option v-for="c in categories" :key="c" :value="c">{{ c }}</option>
  </select>

  <select
    :value="modelValue.series"
    aria-label="按系别筛选"
    @change="patch('series', ($event.target as HTMLSelectElement).value, modelValue)"
  >
    <option value="">全部系别</option>
    <option v-for="s in series" :key="s" :value="s">{{ s }}</option>
  </select>

  <select
    :value="modelValue.cls"
    aria-label="按型号筛选"
    @change="patch('cls', ($event.target as HTMLSelectElement).value, modelValue)"
  >
    <option value="">全部型号</option>
    <option v-for="k in classes" :key="k" :value="k">{{ k }}</option>
  </select>
</template>
