/**
 * 后端接口自动化测试（node:test + 原生 fetch，无需额外测试框架）
 * 运行：npm test
 * 使用独立的临时 SQLite 数据库文件，不会影响开发数据。
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';

const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const testDbFile = path.join(os.tmpdir(), `jianji-test-${stamp}.db`);

process.env.DB_FILE = testDbFile;
process.env.JWT_SECRET = 'unit-test-secret';
process.env.NODE_ENV = 'test';

const { default: app } = await import('../src/app.js');
const { closeDb } = await import('../src/db/index.js');

let server;
let baseUrl;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  closeDb();
  for (const suffix of ['', '-wal', '-shm']) {
    fs.rmSync(testDbFile + suffix, { force: true });
  }
});

/** 简易请求封装：返回 { status, body } */
async function api(method, url, { token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(baseUrl + url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
}

async function registerUser(username, password = '123456') {
  const r = await api('POST', '/api/auth/register', { body: { username, password } });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.data;
}

describe('健康检查与注册登录', () => {
  test('健康检查接口可用', async () => {
    const r = await api('GET', '/api/health');
    assert.equal(r.status, 200);
    assert.equal(r.body.data.status, 'up');
  });

  test('注册参数校验：密码过短 / 用户名非法', async () => {
    const r1 = await api('POST', '/api/auth/register', { body: { username: 'alice', password: '123' } });
    assert.equal(r1.status, 400);
    assert.match(r1.body.message, /密码/);

    const r2 = await api('POST', '/api/auth/register', { body: { username: 'a b', password: '123456' } });
    assert.equal(r2.status, 400);
  });

  let alice;
  test('注册成功并自动初始化默认分类', async () => {
    alice = await registerUser('alice');
    assert.ok(alice.token);
    assert.equal(alice.user.username, 'alice');
    assert.equal(alice.user.nickname, 'alice');
    assert.equal(alice.user.password_hash, undefined, '响应中不能包含密码哈希');

    const cats = await api('GET', '/api/categories', { token: alice.token });
    assert.equal(cats.status, 200);
    assert.equal(cats.body.data.length, 13);
    assert.equal(cats.body.data.filter((c) => c.type === 2).length, 8);
    assert.equal(cats.body.data.filter((c) => c.type === 1).length, 5);
  });

  test('重复用户名注册返回 409', async () => {
    const r = await api('POST', '/api/auth/register', { body: { username: 'ALICE', password: '123456' } });
    assert.equal(r.status, 409);
  });

  test('登录：密码错误返回 401，正确则返回 token', async () => {
    const bad = await api('POST', '/api/auth/login', { body: { username: 'alice', password: 'wrong-password' } });
    assert.equal(bad.status, 401);

    const ok = await api('POST', '/api/auth/login', { body: { username: 'alice', password: '123456' } });
    assert.equal(ok.status, 200);
    assert.ok(ok.body.data.token);

    const me = await api('GET', '/api/auth/me', { token: ok.body.data.token });
    assert.equal(me.status, 200);
    assert.equal(me.body.data.username, 'alice');
  });

  test('未登录 / 伪造 token 访问受保护接口返回 401', async () => {
    const r1 = await api('GET', '/api/bills');
    assert.equal(r1.status, 401);
    const r2 = await api('GET', '/api/bills', { token: 'not-a-real-token' });
    assert.equal(r2.status, 401);
  });
});

describe('账单 CRUD、筛选分页与统计', () => {
  let alice;
  let cats;
  let billId;

  before(async () => {
    alice = await registerUser('crud_user');
    cats = (await api('GET', '/api/categories', { token: alice.token })).body.data;
  });

  const catId = (name, type) => cats.find((c) => c.name === name && c.type === type).id;

  test('新增账单：类型由所选分类决定', async () => {
    const r = await api('POST', '/api/bills', {
      token: alice.token,
      body: { categoryId: catId('餐饮', 2), amount: 32.5, recordDate: '2026-03-05', remark: '食堂午饭' },
    });
    assert.equal(r.status, 201);
    assert.equal(r.body.data.type, 2);
    assert.equal(r.body.data.amount, 32.5);
    assert.equal(r.body.data.categoryName, '餐饮');
    billId = r.body.data.id;

    const r2 = await api('POST', '/api/bills', {
      token: alice.token,
      body: { categoryId: catId('生活费', 1), amount: 1800, recordDate: '2026-03-01', remark: '三月生活费' },
    });
    assert.equal(r2.status, 201);
    assert.equal(r2.body.data.type, 1);

    await api('POST', '/api/bills', {
      token: alice.token,
      body: { categoryId: catId('交通', 2), amount: 4, recordDate: '2026-03-06', remark: '地铁' },
    });
    await api('POST', '/api/bills', {
      token: alice.token,
      body: { categoryId: catId('餐饮', 2), amount: 18, recordDate: '2026-04-02', remark: '奶茶' },
    });
  });

  test('新增账单参数校验：金额 <= 0、不存在的分类', async () => {
    const r1 = await api('POST', '/api/bills', {
      token: alice.token,
      body: { categoryId: catId('餐饮', 2), amount: 0, recordDate: '2026-03-05' },
    });
    assert.equal(r1.status, 400);

    const r2 = await api('POST', '/api/bills', {
      token: alice.token,
      body: { categoryId: 999999, amount: 10, recordDate: '2026-03-05' },
    });
    assert.equal(r2.status, 404);
  });

  test('列表：分页 + 汇总', async () => {
    const r = await api('GET', '/api/bills?page=1&pageSize=2', { token: alice.token });
    assert.equal(r.status, 200);
    const { list, pagination, summary } = r.body.data;
    assert.equal(list.length, 2);
    assert.equal(pagination.total, 4);
    assert.equal(pagination.totalPages, 2);
    assert.equal(summary.income, 1800);
    assert.equal(summary.expense, 54.5);
    // 默认按日期倒序
    assert.equal(list[0].recordDate, '2026-04-02');
  });

  test('列表：按类型、分类、日期范围、关键词筛选', async () => {
    const byType = await api('GET', '/api/bills?type=1', { token: alice.token });
    assert.equal(byType.body.data.list.length, 1);
    assert.equal(byType.body.data.list[0].remark, '三月生活费');

    const byCat = await api(`GET`, `/api/bills?categoryId=${catId('餐饮', 2)}`, { token: alice.token });
    assert.equal(byCat.body.data.list.length, 2);

    const byRange = await api('GET', '/api/bills?startDate=2026-03-01&endDate=2026-03-31', { token: alice.token });
    assert.equal(byRange.body.data.list.length, 3);
    assert.equal(byRange.body.data.summary.expense, 36.5);

    const byKeyword = await api('GET', `/api/bills?keyword=${encodeURIComponent('地铁')}`, { token: alice.token });
    assert.equal(byKeyword.body.data.list.length, 1);

    // LIKE 通配符必须被转义：搜索 % 不应匹配所有记录
    const wildcard = await api('GET', `/api/bills?keyword=${encodeURIComponent('%')}`, { token: alice.token });
    assert.equal(wildcard.body.data.list.length, 0);
  });

  test('修改账单：可更换分类并同步类型与金额', async () => {
    const r = await api('PUT', `/api/bills/${billId}`, {
      token: alice.token,
      body: { categoryId: catId('兼职', 1), amount: 200.8, recordDate: '2026-03-05', remark: '改成了兼职收入' },
    });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.type, 1);
    assert.equal(r.body.data.amount, 200.8);
    assert.equal(r.body.data.categoryName, '兼职');
  });

  test('统计接口：月度概览 / 分类占比 / 年度趋势 / 每日支出', async () => {
    const ov = await api('GET', '/api/stats/overview?year=2026&month=3', { token: alice.token });
    assert.equal(ov.status, 200);
    // 3 月：收入 1800 + 200.8，支出 4
    assert.equal(ov.body.data.income, 2000.8);
    assert.equal(ov.body.data.expense, 4);
    assert.equal(ov.body.data.balance, 1996.8);
    assert.equal(ov.body.data.recordCount, 3);
    assert.equal(ov.body.data.budget, 0);
    assert.equal(ov.body.data.budgetUsage, null);

    const byCat = await api('GET', '/api/stats/by-category?year=2026&month=3&type=2', { token: alice.token });
    assert.equal(byCat.body.data.length, 1);
    assert.equal(byCat.body.data[0].name, '交通');
    assert.equal(byCat.body.data[0].amount, 4);
    assert.equal(byCat.body.data[0].percent, 100);

    const tr = await api('GET', '/api/stats/trend?year=2026', { token: alice.token });
    assert.equal(tr.body.data.months.length, 12);
    assert.equal(tr.body.data.months[2].income, 2000.8);
    assert.equal(tr.body.data.months[3].expense, 18);
    assert.equal(tr.body.data.months[0].expense, 0);

    const dl = await api('GET', '/api/stats/daily?year=2026&month=3', { token: alice.token });
    assert.equal(dl.body.data.days.length, 31);
    // days 数组下标从 0 开始，days[4] 对应 3 月 5 日
    assert.equal(dl.body.data.days[4].income, 200.8);
    assert.equal(dl.body.data.days[4].expense, 0);
    assert.equal(dl.body.data.days[5].expense, 4);
  });

  test('预算与密码修改', async () => {
    const b = await api('PUT', '/api/user/budget', { token: alice.token, body: { monthBudget: 500 } });
    assert.equal(b.status, 200);
    assert.equal(b.body.data.monthBudget, 500);

    const ov = await api('GET', '/api/stats/overview?year=2026&month=3', { token: alice.token });
    assert.equal(ov.body.data.budget, 500);
    assert.equal(ov.body.data.budgetRemaining, 496);
    assert.equal(ov.body.data.budgetUsage, 0.8);

    const wrong = await api('PUT', '/api/user/password', {
      token: alice.token,
      body: { oldPassword: 'wrong', newPassword: 'abcdef' },
    });
    assert.equal(wrong.status, 400);

    const changed = await api('PUT', '/api/user/password', {
      token: alice.token,
      body: { oldPassword: '123456', newPassword: 'abcdef' },
    });
    assert.equal(changed.status, 200);

    const oldLogin = await api('POST', '/api/auth/login', { body: { username: 'crud_user', password: '123456' } });
    assert.equal(oldLogin.status, 401);
    const newLogin = await api('POST', '/api/auth/login', { body: { username: 'crud_user', password: 'abcdef' } });
    assert.equal(newLogin.status, 200);
  });

  test('删除账单', async () => {
    const del = await api('DELETE', `/api/bills/${billId}`, { token: alice.token });
    assert.equal(del.status, 200);
    const again = await api('DELETE', `/api/bills/${billId}`, { token: alice.token });
    assert.equal(again.status, 404);
  });
});

describe('数据隔离（越权防护）与分类管理', () => {
  let alice;
  let bob;
  let aliceBillId;
  let aliceCats;

  before(async () => {
    alice = await registerUser('owner_user');
    bob = await registerUser('other_user');
    aliceCats = (await api('GET', '/api/categories', { token: alice.token })).body.data;
    const r = await api('POST', '/api/bills', {
      token: alice.token,
      body: { categoryId: aliceCats.find((c) => c.type === 2 && c.name === '餐饮').id, amount: 66, recordDate: '2026-05-01', remark: 'alice 的账单' },
    });
    aliceBillId = r.body.data.id;
  });

  test('B 用户看不到 A 用户的账单', async () => {
    const list = await api('GET', '/api/bills', { token: bob.token });
    assert.equal(list.body.data.list.length, 0);
    assert.equal(list.body.data.pagination.total, 0);
  });

  test('B 用户不能查看 / 修改 / 删除 A 用户的账单', async () => {
    const g = await api('GET', `/api/bills/${aliceBillId}`, { token: bob.token });
    assert.equal(g.status, 404);
    const u = await api('PUT', `/api/bills/${aliceBillId}`, {
      token: bob.token,
      body: { categoryId: aliceCats[0].id, amount: 1, recordDate: '2026-05-01' },
    });
    assert.equal(u.status, 404);
    const d = await api('DELETE', `/api/bills/${aliceBillId}`, { token: bob.token });
    assert.equal(d.status, 404);

    // A 的账单原样保留
    const check = await api('GET', `/api/bills/${aliceBillId}`, { token: alice.token });
    assert.equal(check.status, 200);
    assert.equal(check.body.data.amount, 66);
  });

  test('B 用户不能使用 A 用户的分类记账', async () => {
    const r = await api('POST', '/api/bills', {
      token: bob.token,
      body: { categoryId: aliceCats[0].id, amount: 10, recordDate: '2026-05-02' },
    });
    assert.equal(r.status, 404);
  });

  test('B 用户不能修改 / 删除 A 用户的分类', async () => {
    const u = await api('PUT', `/api/categories/${aliceCats[0].id}`, { token: bob.token, body: { name: '黑客改名' } });
    assert.equal(u.status, 404);
    const d = await api('DELETE', `/api/categories/${aliceCats[0].id}`, { token: bob.token });
    assert.equal(d.status, 404);
  });

  test('分类管理：新增、重复校验、有账单的分类禁止删除、空分类可删除', async () => {
    const added = await api('POST', '/api/categories', {
      token: bob.token,
      body: { name: '宠物', type: 2, color: '#ec4899' },
    });
    assert.equal(added.status, 201);
    const newId = added.body.data.id;

    const dup = await api('POST', '/api/categories', { token: bob.token, body: { name: '宠物', type: 2, color: '#ec4899' } });
    assert.equal(dup.status, 409);

    const updated = await api('PUT', `/api/categories/${newId}`, { token: bob.token, body: { name: '猫粮', color: '#f97316' } });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.name, '猫粮');

    // A 的「餐饮」分类下有账单，删除应被拒绝
    const dining = aliceCats.find((c) => c.type === 2 && c.name === '餐饮');
    const blocked = await api('DELETE', `/api/categories/${dining.id}`, { token: alice.token });
    assert.equal(blocked.status, 409);
    assert.match(blocked.body.message, /还有 1 笔账单/);

    const removed = await api('DELETE', `/api/categories/${newId}`, { token: bob.token });
    assert.equal(removed.status, 200);
  });
});