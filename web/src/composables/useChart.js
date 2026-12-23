import { onBeforeUnmount } from 'vue';
import * as echarts from 'echarts/core';
import { BarChart, LineChart, PieChart } from 'echarts/charts';
import { GridComponent, LegendComponent, TitleComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

// 按需引入 ECharts 模块，减小打包体积
echarts.use([BarChart, LineChart, PieChart, GridComponent, LegendComponent, TitleComponent, TooltipComponent, CanvasRenderer]);

/**
 * 图表 Hook：传入 DOM 容器的 ref，返回 render(option) 方法。
 * 内部自动处理初始化、容器尺寸变化时的 resize、组件卸载时的销毁。
 *
 * 注意：ECharts 实例必须用普通变量保存，不能放进 Vue 的 ref/reactive，
 * 否则实例会被包成响应式 Proxy，销毁或重绘时容易出错。
 */
export function useChart(elRef) {
  let chart = null;
  let observer = null;

  const render = (option) => {
    if (!elRef.value) return;
    if (!chart) {
      chart = echarts.init(elRef.value);
      observer = new ResizeObserver(() => chart?.resize());
      observer.observe(elRef.value);
    }
    chart.setOption(option, true);
  };

  onBeforeUnmount(() => {
    observer?.disconnect();
    observer = null;
    if (chart) {
      chart.dispose();
      chart = null;
    }
  });

  return { render };
}

/** 统一的提示框样式 */
export const tooltipStyle = {
  backgroundColor: 'rgba(23, 25, 48, 0.92)',
  borderWidth: 0,
  padding: [10, 14],
  textStyle: { color: '#fff', fontSize: 12 },
  extraCssText: 'border-radius:10px;box-shadow:0 8px 24px rgba(15,23,42,.18);',
};