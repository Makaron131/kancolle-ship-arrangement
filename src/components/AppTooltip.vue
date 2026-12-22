<script setup lang="ts">
import { ref } from 'vue'

const props = defineProps<{
  /** 完整文本：既渲染在内部，也作为浮层内容 */
  text: string
}>()

const trigger = ref<HTMLElement | null>(null)
const visible = ref(false)
const pos = ref({ x: 0, y: 0, above: false })

/** 只有真的被省略（scrollWidth 超出）才显示浮层 */
function show() {
  const el = trigger.value
  if (!el || el.scrollWidth <= el.clientWidth) return
  const r = el.getBoundingClientRect()
  const above = r.bottom + 60 > window.innerHeight
  pos.value = { x: r.left, y: above ? r.top - 6 : r.bottom + 6, above }
  visible.value = true
}

function hide() {
  visible.value = false
}
</script>

<template>
  <span ref="trigger" tabindex="0" @mouseenter="show" @mouseleave="hide" @focus="show" @blur="hide">
    {{ props.text }}
    <Teleport to="body">
      <div
        v-if="visible"
        class="tooltip"
        :style="{
          left: pos.x + 'px',
          top: pos.y + 'px',
          transform: pos.above ? 'translateY(-100%)' : undefined,
        }"
      >
        {{ props.text }}
      </div>
    </Teleport>
  </span>
</template>
