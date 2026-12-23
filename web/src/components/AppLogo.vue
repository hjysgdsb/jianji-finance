<template>
  <svg class="app-logo" :width="size" :height="size" viewBox="0 0 64 64" aria-hidden="true">
    <defs>
      <linearGradient :id="gradId" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#6366f1" />
        <stop offset="1" stop-color="#8b5cf6" />
      </linearGradient>
    </defs>
    <rect width="64" height="64" rx="18" :fill="`url(#${gradId})`" />
    <path
      d="M21 18l11 14 11-14h6L36.5 35.5H44V40h-9.5v4H44v4.5h-9.5V56h-5v-7.5H20V44h9.5v-4H20v-4.5h7.5L15 18z"
      fill="#fff"
    />
  </svg>
</template>

<script setup>
defineProps({
  size: { type: [Number, String], default: 36 },
});

// 每个实例生成唯一渐变 id，避免同页面多次使用时 id 冲突
const gradId = `logo-grad-${Math.random().toString(36).slice(2, 8)}`;
</script>

<style scoped>
.app-logo {
  flex-shrink: 0;
  filter: drop-shadow(0 6px 12px rgba(99, 102, 241, 0.32));
}
</style>