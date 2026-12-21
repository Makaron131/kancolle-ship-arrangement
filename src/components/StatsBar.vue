<script setup lang="ts">
import type { KCData } from '../types'

defineProps<{ data: KCData }>()
</script>

<template>
  <header>
    <h1>舰娘图鉴 · 数据验证</h1>
    <div class="sub">
      {{ data.stats.categories }} 类别 · {{ data.stats.classes }} 型号 · {{ data.stats.cards }} 张卡
      · {{ data.stats.forms }} 个形态 ｜ 来源：
      <a :href="data.source.page" target="_blank" rel="noreferrer">舰娘类别</a> ·
      <a :href="data.source.nav" target="_blank" rel="noreferrer">舰娘导航模板</a> ｜ 生成于
      {{ data.source.generatedAt }}
    </div>
  </header>
</template>
