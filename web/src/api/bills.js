import request from './request';

/** 账单列表：支持 page / pageSize / type / categoryId / startDate / endDate / keyword / sort */
export const getBills = (params) => request.get('/bills', { params });

/** 账单详情 */
export const getBill = (id) => request.get(`/bills/${id}`);

/** 新增一笔收支 */
export const createBill = (data) => request.post('/bills', data);

/** 修改一笔收支 */
export const updateBill = (id, data) => request.put(`/bills/${id}`, data);

/** 删除一笔收支 */
export const deleteBill = (id) => request.delete(`/bills/${id}`);