<script setup lang="ts">
import { nextTick, onUnmounted, ref, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    open: boolean
    title?: string
    message?: string
    confirmText?: string
    cancelText?: string
  }>(),
  { title: '确认', message: '', confirmText: '确定', cancelText: '取消' },
)

const emit = defineEmits<{ confirm: []; cancel: [] }>()

const cancelRef = ref<HTMLButtonElement | null>(null)

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('cancel')
}

watch(
  () => props.open,
  (open) => {
    if (open) {
      nextTick(() => cancelRef.value?.focus())
      window.addEventListener('keydown', onKeydown)
    } else {
      window.removeEventListener('keydown', onKeydown)
    }
  },
  { immediate: true },
)

onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="dialog-mask" @click.self="emit('cancel')">
      <div class="dialog" role="dialog" aria-modal="true" :aria-label="title">
        <h2 class="dialog-title">{{ title }}</h2>
        <p v-if="message" class="dialog-body">{{ message }}</p>
        <div class="dialog-actions">
          <button ref="cancelRef" class="btn" @click="emit('cancel')">{{ cancelText }}</button>
          <button class="btn danger" @click="emit('confirm')">{{ confirmText }}</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
