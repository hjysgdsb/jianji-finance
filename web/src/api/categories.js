import request from './request';

/** 当前用户的全部收支分类（带每个分类的账单数量 billCount） */
export const getCategories = (params) => request.get('/categories', { params });

/** 新增自定义分类 */
export const createCategory = (data) => request.post('/categories', data);

/** 修改分类名称 / 颜色 */
export const updateCategory = (id, data) => request.put(`/categories/${id}`, data);

/** 删除分类（分类下仍有账单时后端会拒绝） */
export const deleteCategory = (id) => request.delete(`/categories/${id}`);