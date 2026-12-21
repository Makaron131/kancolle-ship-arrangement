<script setup lang="ts">
defineProps<{ text?: string }>()
</script>

<template>
  <div class="empty">{{ text ?? '没有匹配结果' }}</div>
</template>
