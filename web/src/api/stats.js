import request from './request';

/** 月度概览：收入、支出、结余、预算使用情况、今日支出、记账笔数 */
export const getOverview = (params) => request.get('/stats/overview', { params });

/** 分类占比：params = { year, month, type } */
export const getCategoryStats = (params) => request.get('/stats/by-category', { params });

/** 年度收支趋势：返回 12 个月的数据 */
export const getYearTrend = (params) => request.get('/stats/trend', { params });

/** 每月每日收支：用于每日支出柱状图 */
export const getDailyStats = (params) => request.get('/stats/daily', { params });