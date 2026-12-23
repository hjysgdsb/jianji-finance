/**
 * 初始化演示数据：demo / 123456
 * 运行：npm run seed（可重复执行，已存在 demo 账号时会跳过）
 * 说明：演示账单以「当前日期」为基准生成最近 3 个月的数据，保证任何时候打开都有内容可看。
 */
import bcrypt from 'bcryptjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { closeDb, db, migrate } from './index.js';
import { createDefaultCategories } from './defaults.js';

const pad = (n) => String(n).padStart(2, '0');

/** 简单的可复现伪随机数（线性同余），保证每次生成的数据风格稳定 */
function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function seedDemo({ silent = false } = {}) {
  migrate();
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get('demo');
  if (existing) {
    if (!silent) console.log('demo 账号已存在，跳过演示数据初始化。');
    return existing.id;
  }

  const rng = createRng(20261222);
  const randInt = (min, max) => Math.floor(rng() * (max - min + 1)) + min;
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const chance = (p) => rng() < p;

  const run = db.transaction(() => {
    const passwordHash = bcrypt.hashSync('123456', 10);
    const info = db
      .prepare('INSERT INTO users (username, password_hash, nickname, month_budget_cents) VALUES (?, ?, ?, ?)')
      .run('demo', passwordHash, '小简', 200000); // 每月预算 2000 元
    const userId = Number(info.lastInsertRowid);
    createDefaultCategories(userId);

    const cats = {};
    for (const c of db.prepare('SELECT * FROM categories WHERE user_id = ?').all(userId)) {
      cats[`${c.type}:${c.name}`] = c.id;
    }

    const insert = db.prepare(
      'INSERT INTO bills (user_id, category_id, type, amount_cents, record_date, remark) VALUES (?, ?, ?, ?, ?, ?)',
    );
    const add = (type, name, cents, date, remark) => insert.run(userId, cats[`${type}:${name}`], type, cents, date, remark);

    const today = new Date();
    // 生成最近 3 个月（含本月）的账单
    for (let offset = 2; offset >= 0; offset--) {
      const first = new Date(today.getFullYear(), today.getMonth() - offset, 1);
      const y = first.getFullYear();
      const m = first.getMonth() + 1;
      const daysInMonth = new Date(y, m, 0).getDate();
      const maxDay = offset === 0 ? today.getDate() : daysInMonth;
      const date = (day) => `${y}-${pad(m)}-${pad(Math.min(day, maxDay))}`;

      // —— 收入 ——
      add(1, '生活费', 180000, date(1), '本月生活费');
      add(1, '兼职', randInt(300, 600) * 100, date(randInt(8, 16)), pick(['周末兼职', '家教课酬', '校内勤工俭学']));
      if (offset === 1) add(1, '奖学金', 50000, date(15), '校级三等奖学金');
      if (offset === 2) add(1, '红包', 20000, date(10), '表哥结婚红包');

      // —— 固定支出 ——
      add(2, '居住', 3900, date(2), '话费充值');
      add(2, '居住', randInt(4500, 7500), date(5), '宿舍水电分摊');

      // —— 日常支出 ——
      for (let day = 1; day <= maxDay; day++) {
        if (chance(0.5)) add(2, '餐饮', randInt(500, 900), date(day), pick(['食堂早餐', '包子豆浆', '面包牛奶']));
        if (chance(0.85)) add(2, '餐饮', randInt(1200, 2000), date(day), pick(['食堂午饭', '烤肉饭', '麻辣香锅', '瓦香鸡', '牛肉面', '黄焖鸡']));
        if (chance(0.7)) add(2, '餐饮', randInt(1100, 2000), date(day), pick(['食堂晚饭', '麻辣烫', '盖浇饭', '蛋炒饭', '螺蛳粉']));
        if (chance(0.25)) add(2, '餐饮', randInt(600, 1400), date(day), pick(['奶茶', '水果', '烤肠', '夜宵', '冰淇淋']));
        if (chance(0.3)) add(2, '交通', randInt(200, 600), date(day), pick(['公交', '地铁', '共享单车']));
        if (chance(0.06)) add(2, '交通', randInt(1800, 3200), date(day), '打车回学校');
        if (chance(0.1)) add(2, '购物', randInt(3000, 12000), date(day), pick(['超市采购', '买日用品', '网购', '衣服', '洗衣液', '学习文具']));
        if (chance(0.06)) add(2, '娱乐', randInt(2000, 10000), date(day), pick(['看电影', '和同学聚餐', '游戏月卡', 'KTV', '剧本杀']));
        if (chance(0.05)) add(2, '学习', randInt(1500, 8000), date(day), pick(['买教材', '打印资料', '网课', '四六级报名']));
        if (chance(0.02)) add(2, '医疗', randInt(1500, 4000), date(day), pick(['感冒药', '创可贴', '校医院']));
      }
    }
    return userId;
  });

  const userId = run();
  if (!silent) {
    const count = db.prepare('SELECT COUNT(*) AS c FROM bills WHERE user_id = ?').get(userId).c;
    console.log(`演示数据初始化完成：体验账号 demo / 123456，共生成 ${count} 笔账单。`);
  }
  return userId;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  seedDemo();
  closeDb();
}