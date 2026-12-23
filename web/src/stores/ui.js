import { defineStore } from 'pinia';

/**
 * 全局 UI 状态：
 *   - billDialog：记一笔 / 编辑账单弹窗（任何页面都可以唤起）
 *   - dataVersion：账单 / 分类发生变更后自增，各页面 watch 它来刷新数据
 */
export const useUiStore = defineStore('ui', {
  state: () => ({
    billDialog: { visible: false, bill: null, prefill: null },
    dataVersion: 0,
  }),

  actions: {
    openCreate(prefill = null) {
      this.billDialog = { visible: true, bill: null, prefill };
    },
    openEdit(bill) {
      this.billDialog = { visible: true, bill, prefill: null };
    },
    closeBillDialog() {
      this.billDialog.visible = false;
    },
    notifyChanged() {
      this.dataVersion += 1;
    },
  },
});