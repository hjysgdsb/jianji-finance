import { onBeforeUnmount, onMounted, ref } from 'vue';

/**
 * 响应式容器宽度：供图表按屏幕尺寸微调 grid / 字号
 * 例：const { width } = useElementWidth(chartWrapRef)
 */
export function useElementWidth(elRef) {
  const width = ref(0);
  let ro;
  onMounted(() => {
    if (!elRef.value) return;
    width.value = elRef.value.clientWidth;
    ro = new ResizeObserver((entries) => {
      width.value = Math.round(entries[0].contentRect.width);
    });
    ro.observe(elRef.value);
  });
  onBeforeUnmount(() => ro?.disconnect());
  return { width };
}

/** 判断当前是否为移动端视口（< 900px 时主布局切换为底部导航） */
export function useIsMobile(breakpoint = 900) {
  const isMobile = ref(typeof window !== 'undefined' ? window.innerWidth < breakpoint : false);
  const onResize = () => {
    isMobile.value = window.innerWidth < breakpoint;
  };
  onMounted(() => window.addEventListener('resize', onResize));
  onBeforeUnmount(() => window.removeEventListener('resize', onResize));
  return isMobile;
}