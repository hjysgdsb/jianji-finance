import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

fs.mkdirSync(path.dirname(config.dbFile), { recursive: true });

export const db = new Database(config.dbFile);

// WAL 模式提升读写并发；开启外键约束，保证关联数据一致性
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

/** 执行 schema.sql，建表 + 建索引（幂等，可重复执行） */
export function migrate() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  db.exec(schema);
}

export function closeDb() {
  db.close();
}