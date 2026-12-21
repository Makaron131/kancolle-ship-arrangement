<script setup lang="ts">
import type { KCData } from '../types'

defineProps<{ data: KCData }>()
</script>

<template>
  <header>
    <h1>舰娘图鉴 · 数据验证</h1>
    <div class="sub">
      {{ data.stats.categories }} 类别 · {{ data.stats.classes }} 型号 · {{ data.stats.cards }} 张卡
      · {{ data.stats.forms }} 个形态 ｜ 数据来源：舰娘百科 舰娘类别 / 舰娘导航模板 ｜ 生成于
      {{ data.source.generatedAt }}
    </div>
  </header>
</template>
