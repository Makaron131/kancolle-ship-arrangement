<script setup lang="ts">
import { messageText, messageType } from '../composables/useMessage'
</script>

<template>
  <Teleport to="body">
    <Transition name="msg">
      <div
        v-if="messageText"
        class="app-message"
        :class="`app-message-${messageType}`"
        role="status"
        aria-live="polite"
      >
        <svg class="app-message-icon" viewBox="0 0 20 20" aria-hidden="true">
          <circle class="app-message-disc" cx="10" cy="10" r="10" />
          <path
            v-if="messageType === 'success'"
            class="app-message-glyph"
            d="M5.8 10.3 8.7 13.2 14.2 7.4"
          />
          <path
            v-else-if="messageType === 'error'"
            class="app-message-glyph"
            d="M10 5.6v5.2M10 13.6v.6"
          />
          <path v-else class="app-message-glyph" d="M10 9.2v5M10 6.2v.6" />
        </svg>
        <span>{{ messageText }}</span>
      </div>
    </Transition>
  </Teleport>
</template>
