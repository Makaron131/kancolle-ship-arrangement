<script setup lang="ts">
import { ref } from 'vue'

defineProps<{ modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const input = ref<HTMLInputElement | null>(null)

function onInput(e: Event) {
  emit('update:modelValue', (e.target as HTMLInputElement).value)
}

function focus() {
  input.value?.focus()
  input.value?.select()
}

defineExpose({ focus })
</script>

<template>
  <input
    ref="input"
    type="search"
    :value="modelValue"
    placeholder="搜名字 / 图鉴号，如：赤城、006、翔鹤（按 / 聚焦）"
    aria-label="搜索舰船"
    @input="onInput"
  />
</template>
