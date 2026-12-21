<script setup lang="ts">
withDefaults(
  defineProps<{
    modelValue: string
    options: { value: string; label: string }[]
    /** 无障碍名，写到 select 的 aria-label 上 */
    label: string
    /** 有值且可清空时，箭头换成 × 按钮 */
    clearable?: boolean
    clearLabel?: string
    size?: 'md' | 'lg'
  }>(),
  { clearable: false, clearLabel: '清除筛选', size: 'md' },
)

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
</script>

<template>
  <div class="app-select" :class="`size-${size}`">
    <select
      class="app-select-native"
      :class="{ 'is-set': clearable && !!modelValue }"
      :value="modelValue"
      :aria-label="label"
      @change="emit('update:modelValue', ($event.target as HTMLSelectElement).value)"
    >
      <option v-for="o in options" :key="o.value" :value="o.value">{{ o.label }}</option>
    </select>
    <button
      v-if="clearable && modelValue"
      class="app-select-clear"
      :aria-label="clearLabel"
      @click="emit('update:modelValue', '')"
    >
      ×
    </button>
  </div>
</template>
