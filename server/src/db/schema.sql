-- ============================================================
-- 简记 · 个人收支记账系统 数据库结构（SQLite）
-- 设计要点：
--   1. 所有金额以「分」为单位用整数存储（amount_cents），避免浮点误差
--   2. 账单通过 user_id 归属到用户，接口层强制按当前登录用户过滤
--   3. 建立联合索引，支撑「按用户 + 日期 / 类型 / 分类」的筛选与分页
-- ============================================================

PRAGMA foreign_keys = ON;

-- 用户表
CREATE TABLE IF NOT EXISTS users (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  username           TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  password_hash      TEXT    NOT NULL,
  nickname           TEXT    NOT NULL DEFAULT '',
  month_budget_cents INTEGER NOT NULL DEFAULT 0 CHECK (month_budget_cents >= 0),
  created_at         TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at         TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 收支分类表（每个用户注册时自动初始化一套默认分类，也可自定义）
CREATE TABLE IF NOT EXISTS categories (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL,
  name       TEXT    NOT NULL,
  type       INTEGER NOT NULL CHECK (type IN (1, 2)),   -- 1 = 收入，2 = 支出
  color      TEXT    NOT NULL DEFAULT '#6366f1',
  created_at TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
  UNIQUE (user_id, type, name),                          -- 同一用户同一类型下分类名唯一
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- 记账流水表（核心业务表）
CREATE TABLE IF NOT EXISTS bills (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL,
  category_id  INTEGER NOT NULL,
  type         INTEGER NOT NULL CHECK (type IN (1, 2)),  -- 1 = 收入，2 = 支出（与所属分类一致）
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  record_date  TEXT    NOT NULL CHECK (record_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  remark       TEXT    NOT NULL DEFAULT '',
  created_at   TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at   TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE RESTRICT
);

-- 索引：列表页按「用户 + 日期倒序」分页、按类型/分类筛选、统计聚合都依赖这些索引
CREATE INDEX IF NOT EXISTS idx_bills_user_date     ON bills (user_id, record_date DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_bills_user_type     ON bills (user_id, type, record_date DESC);
CREATE INDEX IF NOT EXISTS idx_bills_user_category ON bills (user_id, category_id, record_date DESC);
CREATE INDEX IF NOT EXISTS idx_categories_user     ON categories (user_id, type);