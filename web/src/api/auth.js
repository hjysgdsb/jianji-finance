import request from './request';

/** 登录：成功返回 { token, user } */
export const login = (data) => request.post('/auth/login', data);

/** 注册：成功返回 { token, user }，同时自动初始化默认收支分类 */
export const register = (data) => request.post('/auth/register', data);

/** 获取当前登录用户信息 */
export const getMe = () => request.get('/auth/me');