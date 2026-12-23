import request from './request';

/** 修改昵称 */
export const updateProfile = (data) => request.put('/user/profile', data);

/** 设置每月预算（单位：元，0 表示不设置） */
export const updateBudget = (data) => request.put('/user/budget', data);

/** 修改密码 */
export const changePassword = (data) => request.put('/user/password', data);