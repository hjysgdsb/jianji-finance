<template>
  <span
    class="cat-badge"
    :style="{
      width: `${size}px`,
      height: `${size}px`,
      fontSize: `${Math.round(size * 0.4)}px`,
      color,
      background: hexToRgba(color, 0.13),
      borderRadius: `${Math.round(size * 0.32)}px`,
    }"
  >
    {{ initial }}
  </span>
</template>

<script setup>
import { computed } from 'vue';
import { hexToRgba } from '@/utils/format';

const props = defineProps({
  name: { type: String, default: '' },
  color: { type: String, default: '#6366f1' },
  size: { type: Number, default: 40 },
});

const initial = computed(() => (props.name || '其').trim().slice(0, 1));
</script>

<style scoped>
.cat-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-weight: 700;
  line-height: 1;
  user-select: none;
}
</style>