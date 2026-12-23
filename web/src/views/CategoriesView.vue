<template>
  <div class="cats">
    <!-- 工具栏 -->
    <div class="cats-toolbar">
      <div class="seg" role="tablist" aria-label="分类类型">
        <button type="button" class="seg__btn" :class="{ active: activeType === 2 }" @click="activeType = 2">
          支出分类 <i class="num">{{ expenseCats.length }}</i>
        </button>
        <button type="button" class="seg__btn" :class="{ active: activeType === 1 }" @click="activeType = 1">
          收入分类 <i class="num">{{ incomeCats.length }}</i>
        </button>
      </div>
      <button type="button" class="btn btn-primary add-btn" @click="openCreate">
        <el-icon :size="15"><Plus /></el-icon>
        新增{{ activeType === 2 ? '支出' : '收入' }}分类
      </button>
    </div>

    <!-- 分类卡片 -->
    <section class="card cats-card">
      <div v-if="visibleCats.length" class="cat-grid">
        <div v-for="c in visibleCats" :key="c.id" class="cat-card">
          <CategoryBadge :name="c.name" :color="c.color" :size="44" />
          <div class="cat-card__main">
            <div class="cat-card__name">{{ c.name }}</div>
            <div class="cat-card__count">{{ c.billCount }} 笔账单</div>
          </div>
          <div class="cat-card__actions">
            <button type="button" class="icon-btn" aria-label="编辑分类" @click="openEdit(c)">
              <el-icon :size="16"><EditPen /></el-icon>
            </button>
            <button type="button" class="icon-btn is-danger" aria-label="删除分类" @click="removeCategory(c)">
              <el-icon :size="16"><Delete /></el-icon>
            </button>
          </div>
        </div>
      </div>

      <div v-else class="empty">
        <span class="empty__icon">🏷️</span>
        <div class="empty__title">还没有{{ activeType === 2 ? '支出' : '收入' }}分类</div>
        <div class="empty__desc">添加一个分类，记账时就能给账单归类了</div>
        <button type="button" class="btn btn-primary empty-btn" @click="openCreate">
          <el-icon><Plus /></el-icon>新增分类
        </button>
      </div>
    </section>

    <p class="cats-tip">
      <el-icon :size="14"><InfoFilled /></el-icon>
      小提示：已经被账单使用的分类不能直接删除，可以先把相关账单改到其他分类；分类创建后类型不能修改。
    </p>

    <!-- 新增 / 编辑弹窗 -->
    <el-dialog
      v-model="dialog.visible"
      class="cat-dialog"
      width="420px"
      align-center
      append-to-body
      :show-close="false"
      :close-on-click-modal="false"
    >
      <div class="dlg">
        <header class="dlg__head">
          <div>
            <div class="dlg__title">{{ dialog.mode === 'edit' ? '编辑分类' : '新增分类' }}</div>
            <div class="dlg__sub">{{ dialog.mode === 'edit' ? '可以修改分类名称和标识颜色' : '取一个好认的名字，再挑一个喜欢的颜色' }}</div>
          </div>
          <button type="button" class="dlg__close" aria-label="关闭" @click="dialog.visible = false">
            <el-icon :size="18"><Close /></el-icon>
          </button>
        </header>

        <div class="field">
          <label class="field__label">分类类型</label>
          <div class="type-pills" :class="{ 'is-locked': dialog.mode === 'edit' }">
            <button
              type="button"
              :class="{ active: dialog.type === 2 }"
              :disabled="dialog.mode === 'edit'"
              @click="dialog.type = 2"
            >
              支出
            </button>
            <button
              type="button"
              :class="{ active: dialog.type === 1 }"
              :disabled="dialog.mode === 'edit'"
              @click="dialog.type = 1"
            >
              收入
            </button>
          </div>
        </div>

        <div class="field">
          <label class="field__label">分类名称</label>
          <el-input
            v-model="dialog.name"
            size="large"
            maxlength="8"
            show-word-limit
            placeholder="例如：宠物、健身、理财"
            @keyup.enter="save"
          />
        </div>

        <div class="field">
          <label class="field__label">标识颜色</label>
          <div class="palette">
            <button
              v-for="color in COLORS"
              :key="color"
              type="button"
              class="swatch"
              :class="{ active: dialog.color === color }"
              :style="{
                background: color,
                boxShadow: dialog.color === color ? `0 0 0 2.5px #fff, 0 0 0 4.5px ${color}` : 'none',
              }"
              :aria-label="`选择颜色 ${color}`"
              @click="dialog.color = color"
            >
              <el-icon v-if="dialog.color === color" :size="15"><Check /></el-icon>
            </button>
          </div>
        </div>

        <div class="preview">
          <CategoryBadge :name="dialog.name || '分'" :color="dialog.color" :size="44" />
          <div class="preview__text">
            <strong>{{ dialog.name || '分类预览' }}</strong>
            <span>{{ dialog.type === 2 ? '支出分类' : '收入分类' }}</span>
          </div>
        </div>

        <footer class="dlg__foot">
          <button type="button" class="btn" @click="dialog.visible = false">取消</button>
          <button type="button" class="btn btn-primary dlg__save" :disabled="saving" @click="save">
            {{ saving ? '保存中…' : dialog.mode === 'edit' ? '保存修改' : '添加分类' }}
          </button>
        </footer>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Check, Close, Delete, EditPen, InfoFilled, Plus } from '@element-plus/icons-vue';
import {
  createCategory,
  deleteCategory,
  getCategories,
  updateCategory,
} from '@/api/categories';
import CategoryBadge from '@/components/CategoryBadge.vue';
import { useUiStore } from '@/stores/ui';

const COLORS = ['#f97316', '#ef4444', '#ec4899', '#8b5cf6', '#6366f1', '#3b82f6', '#0ea5e9', '#14b8a6', '#10b981', '#eab308', '#94a3b8'];

const ui = useUiStore();

const categories = ref([]);
const activeType = ref(2);
const saving = ref(false);

const dialog = reactive({
  visible: false,
  mode: 'create',
  id: null,
  type: 2,
  name: '',
  color: COLORS[0],
});

const expenseCats = computed(() => categories.value.filter((c) => c.type === 2));
const incomeCats = computed(() => categories.value.filter((c) => c.type === 1));
const visibleCats = computed(() => (activeType.value === 2 ? expenseCats.value : incomeCats.value));

async function loadCategories() {
  try {
    categories.value = await getCategories();
  } catch {
    categories.value = [];
  }
}

function openCreate() {
  const list = activeType.value === 2 ? expenseCats.value : incomeCats.value;
  dialog.mode = 'create';
  dialog.id = null;
  dialog.type = activeType.value;
  dialog.name = '';
  // 优先选一个当前列表还没用过的颜色
  dialog.color = COLORS.find((c) => !list.some((item) => item.color === c)) || COLORS[Math.floor(Math.random() * COLORS.length)];
  dialog.visible = true;
}

function openEdit(category) {
  dialog.mode = 'edit';
  dialog.id = category.id;
  dialog.type = category.type;
  dialog.name = category.name;
  dialog.color = category.color;
  dialog.visible = true;
}

async function save() {
  if (saving.value) return;
  const name = dialog.name.trim();
  if (!name) {
    ElMessage.warning('请输入分类名称');
    return;
  }
  if (name.length > 8) {
    ElMessage.warning('分类名称最多 8 个字');
    return;
  }

  saving.value = true;
  try {
    if (dialog.mode === 'edit') {
      await updateCategory(dialog.id, { name, color: dialog.color });
      ElMessage.success('分类已更新');
    } else {
      await createCategory({ name, type: dialog.type, color: dialog.color });
      ElMessage.success('分类已添加');
      activeType.value = dialog.type;
    }
    dialog.visible = false;
    ui.notifyChanged();
    await loadCategories();
  } catch {
    /* 错误已由拦截器提示 */
  } finally {
    saving.value = false;
  }
}

async function removeCategory(category) {
  try {
    await ElMessageBox.confirm(
      category.billCount > 0
        ? `「${category.name}」下还有 ${category.billCount} 笔账单，如果确认删除，系统会拒绝并提示你。`
        : `确定要删除分类「${category.name}」吗？`,
      '删除分类',
      {
        confirmButtonText: '删除',
        cancelButtonText: '取消',
        type: 'warning',
        confirmButtonClass: 'el-button--danger',
      },
    );
  } catch {
    return;
  }

  try {
    await deleteCategory(category.id);
    ElMessage.success('分类已删除');
    ui.notifyChanged();
    await loadCategories();
  } catch {
    /* 有账单时后端返回 409，拦截器已弹出原因 */
  }
}

onMounted(loadCategories);
</script>

<style scoped>
.cats {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.cats-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.seg {
  display: inline-flex;
  padding: 4px;
  gap: 2px;
  border-radius: 12px;
  background: #eef0f7;
}

.seg__btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 18px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text-2);
  transition: all 0.18s ease;
}

.seg__btn i {
  font-style: normal;
  font-size: 11.5px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 99px;
  background: rgba(20, 23, 46, 0.06);
  color: var(--text-3);
}

.seg__btn.active {
  background: #fff;
  color: var(--primary);
  box-shadow: 0 3px 10px -3px rgba(20, 23, 46, 0.18);
}

.seg__btn.active i {
  background: var(--primary-soft);
  color: var(--primary);
}

.add-btn {
  height: 40px;
  padding: 0 16px;
  font-size: 13.5px;
}

.cats-card {
  padding: 22px;
  min-height: 260px;
}

.cat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 12px;
}

.cat-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 12px 14px 14px;
  border-radius: 16px;
  border: 1px solid var(--border);
  background: #fff;
  transition: all 0.18s ease;
}

.cat-card:hover {
  border-color: #d4d7ea;
  box-shadow: 0 10px 24px -18px rgba(20, 23, 46, 0.35);
  transform: translateY(-1px);
}

.cat-card__main {
  flex: 1;
  min-width: 0;
}

.cat-card__name {
  font-size: 15px;
  font-weight: 700;
  color: var(--text);
  line-height: 1.4;
}

.cat-card__count {
  margin-top: 1px;
  font-size: 12px;
  color: var(--text-3);
}

.cat-card__actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}

.empty-btn {
  margin-top: 16px;
  height: 38px;
  padding: 0 16px;
  font-size: 13px;
}

.cats-tip {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 0 4px;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--text-3);
}

.cats-tip .el-icon {
  flex-shrink: 0;
  margin-top: 2px;
  color: var(--primary);
}

/* ---------------- 弹窗 ---------------- */
.dlg {
  padding: 24px 24px 20px;
}

.dlg__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.dlg__title {
  font-size: 19px;
  font-weight: 800;
}

.dlg__sub {
  margin-top: 2px;
  font-size: 12.5px;
  color: var(--text-3);
}

.dlg__close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: 0;
  border-radius: 50%;
  color: var(--text-2);
  background: var(--surface-2);
  transition: all 0.16s ease;
}

.dlg__close:hover {
  color: var(--text);
  background: var(--border);
}

.field {
  margin-bottom: 16px;
}

.field__label {
  display: block;
  margin-bottom: 8px;
  font-size: 13px;
  font-weight: 700;
  color: var(--text-2);
}

.type-pills {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.type-pills button {
  height: 40px;
  border: 1.5px solid var(--border);
  border-radius: 12px;
  background: #fff;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-2);
  transition: all 0.16s ease;
}

.type-pills button.active:first-child {
  color: var(--expense);
  border-color: var(--expense);
  background: var(--expense-soft);
}

.type-pills button.active:last-child {
  color: var(--income);
  border-color: var(--income);
  background: var(--income-soft);
}

.type-pills.is-locked button {
  cursor: not-allowed;
  opacity: 0.85;
}

.palette {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.swatch {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  color: #fff;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.swatch:hover {
  transform: scale(1.1);
}

.swatch.active {
  transform: scale(1.06);
}

.preview {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  margin-bottom: 18px;
  border-radius: 14px;
  background: var(--surface-2);
}

.preview__text {
  display: flex;
  flex-direction: column;
  line-height: 1.4;
}

.preview__text strong {
  font-size: 15px;
  font-weight: 700;
  color: var(--text);
}

.preview__text span {
  font-size: 12px;
  color: var(--text-3);
}

.dlg__foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.dlg__save {
  min-width: 112px;
  height: 40px;
}

@media (max-width: 640px) {
  .cats-toolbar {
    flex-direction: column;
    align-items: stretch;
  }
  .seg {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
  .seg__btn {
    justify-content: center;
  }
  .cats-card {
    padding: 14px;
  }
  .cat-grid {
    grid-template-columns: 1fr;
  }
}
</style>