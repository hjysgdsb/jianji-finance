# 简记 · 个人收支记账系统

> 《前端框架应用开发》项目化考核作品 —— 一套面向大学生 / 年轻上班族的**全栈个人收支记账系统**。
> 前端 Vue 3 + Vite，后端 Node.js（Express）+ SQLite，支持桌面端与移动端自适应，单服务即可部署上线。

<p>
  <img src="docs/screenshots/dashboard.png" alt="桌面端 - 概览" width="100%" />
</p>

---

## 一、项目简介

「简记」取「简单记一笔」之意。市面上的记账 App 大多功能臃肿、广告繁多，而学生群体真正的需求其实很朴素：**记一笔要快、花在哪要清、每月别超支**。

系统围绕「记一笔 → 看流水 → 看统计 → 管预算」这条主线设计：

- **记一笔**：金额、分类、日期、备注四步完成，常用金额一键填入，桌面端弹窗 / 移动端底部抽屉两种形态；
- **看流水**：按类型、分类、日期范围、关键词组合筛选，支持排序与分页，按天分组展示当日小计；
- **看统计**：月度收支概览、支出分类占比环形图、每日支出柱状图、年度收支趋势柱状图；
- **管预算**：设置月度预算，概览页与侧边栏实时显示使用进度；
- **数据隔离**：每个账号只能看到自己的账单与分类，接口层强制按登录用户过滤。

### 功能截图

| 流水页（筛选 / 分组 / 分页） | 统计页（ECharts 图表） |
| --- | --- |
| ![流水](docs/screenshots/bills.png) | ![统计](docs/screenshots/stats.png) |

| 记一笔弹窗 | 移动端适配（390 × 844） |
| --- | --- |
| ![记一笔](docs/screenshots/bill-dialog.png) | ![移动端](docs/screenshots/mobile-bills.png) |

---

## 二、功能清单

### 1. 用户与权限

- 用户名 + 密码注册（自动初始化 8 个支出分类 + 5 个收入分类）、登录、退出；
- 登录态使用 JWT（默认 7 天有效），密码使用 bcrypt（10 轮加盐）加密存储，数据库中不保存明文；
- 路由守卫：未登录访问业务页面自动跳转登录页并记录来源地址；已登录访问登录页自动回到概览；
- 接口鉴权：除注册 / 登录 / 健康检查外全部接口校验 `Authorization: Bearer <token>`；
- **水平越权防护**：账单、分类的查询 / 修改 / 删除 SQL 均带 `user_id = 当前用户` 条件，A 用户无法读取或操作 B 用户的任何数据（有专项自动化测试覆盖）。

### 2. 记账流水（CRUD + 搜索 + 分页）

- 新增、编辑、删除账单（删除有二次确认）；
- 金额以「分」整数入库、接口与前端按「元」展示，规避浮点精度问题；
- 筛选：类型（全部 / 支出 / 收入）、分类、日期范围、备注关键词（模糊匹配）；
- 排序：最新优先 / 最早优先 / 金额从高到低 / 金额从低到高；
- 分页：每页 10 条，带总条数、总页数；
- 列表按日期分组，显示「今天 / 昨天 / X 月 X 日」及当日收支小计；顶部实时汇总当前筛选条件下的支出合计、收入合计与结余。

### 3. 数据统计（ECharts 5）

- 月度概览：本月收入、支出、结余、结余率、预算使用比例；
- 支出分类占比：环形图 + 图例列表（金额、笔数、百分比、占比条）；
- 每日支出：当月每日支出柱状图，并标出「最高单日」；
- 年度收支趋势：按月的收入 / 支出双柱柱状图；
- 支持切换统计月份 / 年份，图表随窗口尺寸自适应。

### 4. 分类管理与个人设置

- 分类可按支出 / 收入分栏查看，支持新增（选图标色）、重命名、换色、删除；
- 已被账单引用的分类禁止删除（外键 `ON DELETE RESTRICT` 兜底），空分类可删除；
- 修改昵称、设置月度预算（快捷档位 1000 / 1500 / 2000 / 3000）、修改密码（校验原密码）。

### 5. 体验与适配

- 响应式布局：≥ 900px 为左侧导航 + 内容区；< 900px 自动切换为顶部栏 + 底部 Tab 栏 + 中间悬浮「＋」按钮，弹窗改为底部抽屉；
- 品牌化 UI：自定义设计变量（主色渐变 `#6366f1 → #8b5cf6`、收支语义色、卡片圆角与阴影），非组件库默认皮肤；
- 交互反馈：统一 Toast 提示、按钮 loading、空状态引导、骨架/过渡动画、图表懒渲染。

---

## 三、技术栈

| 层次 | 选型 | 说明 |
| --- | --- | --- |
| 前端框架 | Vue 3.5（`<script setup>` 组合式 API） | 单文件组件 + `ref / computed / watch` |
| 构建工具 | Vite 6 | 开发热更新、`@` 路径别名、`/api` 代理、按依赖拆分 chunk |
| 路由 | Vue Router 4 | 嵌套路由、全局前置守卫、懒加载页面 |
| 状态管理 | Pinia 2 | `user`（登录态 / 用户信息）、`ui`（全局「记一笔」弹窗与提示） |
| UI 组件 | Element Plus 2.9 + @element-plus/icons-vue | 表单、日期选择、弹窗、分页、消息提示等，并做了主题变量覆盖 |
| 图表 | ECharts 5.6 | 环形图、柱状图；封装 `useChart` 组合式函数管理实例与 resize |
| HTTP | axios 1.7 | 请求 / 响应拦截器：自动携带 token、统一解包、统一报错、401 自动登出 |
| 后端 | Node.js ≥ 22 LTS（22 / 24）+ Express 4 | ESM 模块，分层：routes → middleware → controllers → db |
| 数据库 | SQLite（better-sqlite3 12） | 单文件、零配置；WAL 模式 + 外键约束；启动自动建表 |
| 鉴权 | jsonwebtoken 9 + bcryptjs 2.4 | JWT + 密码哈希 |
| 校验 | zod 3 | 请求体 / 查询参数 / 路径参数统一校验中间件 |
| 安全 | helmet 8、cors 2、express-rate-limit 7 | 安全响应头、跨域白名单、登录注册接口限流 |
| 测试 | Node.js 内置 `node:test` + fetch | 19 项接口自动化测试，覆盖鉴权、CRUD、统计、越权 |
| 部署 | 阿里云 ECS：Nginx 托管 `web/dist` + 反向代理 `/api` → Node（systemd 守护） | 一键脚本 `deploy/aliyun-deploy.sh`；另提供 Docker / Render 配置 |

---

## 四、系统设计

### 4.1 总体架构

```
┌──────────────────────────────────────────────────────────────┐
│                         浏览器（PC / 手机）                     │
│  Vue3 SPA：LoginView · DashboardView · BillsView · StatsView   │
│            CategoriesView · ProfileView                        │
│  Vue Router（守卫） · Pinia（user / ui） · ECharts · Element Plus │
└───────────────────────────┬──────────────────────────────────┘
                            │ HTTP / JSON（/api/**，Bearer Token）
┌───────────────────────────▼──────────────────────────────────┐
│                    Express 应用（server/src）                  │
│  helmet → cors → json → 静态资源(web/dist) → 路由               │
│  routes（zod 校验）→ authRequired（JWT）→ controllers → SQL     │
│  errorHandler：统一错误响应 { code, message, data }             │
└───────────────────────────┬──────────────────────────────────┘
                            │ better-sqlite3（同步 API、预编译语句）
┌───────────────────────────▼──────────────────────────────────┐
│                 SQLite 数据库文件（server/data/finance.db）      │
│     users 1 ──< categories 1 ──< bills >── 1 users             │
└──────────────────────────────────────────────────────────────┘
```

- **统一响应结构**：成功 `{ code: 0, message: "ok", data: ... }`；失败 `{ code: HTTP状态码, message: "错误说明", data: null }`。前端 axios 响应拦截器直接解包 `data`，业务代码里不再层层判断。
- **单服务部署**：`npm run build` 后 `web/dist` 存在时，Express 自动托管静态资源，并对非 `/api` 的 GET 请求回退到 `index.html`（History 路由刷新不 404）。开发期则前后端分离，Vite 把 `/api` 代理到 3000 端口。

### 4.2 前端目录结构

```
web/
├── index.html                 # 入口 HTML（移动端 viewport 等 meta）
├── vite.config.js             # 别名 @、/api 代理、echarts/element-plus 拆包
├── public/favicon.svg         # 站点图标
└── src/
    ├── main.js                # 创建应用，注册 Pinia / Router / Element Plus(中文)
    ├── App.vue                # 根组件
    ├── router/index.js        # 路由表 + 登录守卫 + 页面标题
    ├── stores/
    │   ├── user.js            # token 持久化(localStorage)、用户信息、登录/登出
    │   └── ui.js              # 全局「记一笔」弹窗开关与编辑对象
    ├── api/
    │   ├── request.js         # axios 实例与拦截器
    │   ├── auth.js / user.js / bills.js / categories.js / stats.js
    ├── layouts/MainLayout.vue # 侧边栏(桌面) + 顶部栏 / 底部 Tab(移动) + 全局记账弹窗
    ├── components/
    │   ├── AppLogo.vue        # 品牌 Logo
    │   ├── CategoryBadge.vue  # 分类圆形色块徽标
    │   └── BillDialog.vue     # 记一笔 / 编辑账单（桌面弹窗、移动底部抽屉）
    ├── composables/
    │   ├── useChart.js        # ECharts 实例生命周期 + ResizeObserver 自适应
    │   └── useElementWidth.js # 读取元素宽度（日历热力等局部自适应）
    ├── utils/format.js        # 金额、日期、星期等格式化
    ├── styles/main.css        # 设计变量、通用卡片/按钮、响应式显隐
    └── views/
        ├── LoginView.vue      # 登录 / 注册（左侧品牌展示 + 右侧表单）
        ├── DashboardView.vue  # 概览
        ├── BillsView.vue      # 流水
        ├── StatsView.vue      # 统计
        ├── CategoriesView.vue # 分类
        ├── ProfileView.vue    # 我的
        └── NotFoundView.vue   # 404
```

### 4.3 后端目录结构

```
server/
├── package.json
├── .env.example               # 环境变量示例
├── tests/api.test.js          # 19 项接口自动化测试（使用独立临时数据库）
└── src/
    ├── index.js               # 启动 HTTP 服务 + 优雅退出
    ├── app.js                 # 中间件装配、路由挂载、静态托管、错误处理
    ├── config.js              # 读取环境变量并给出默认值（生产环境强制 JWT_SECRET）
    ├── db/
    │   ├── index.js           # 打开数据库、WAL、外键、migrate()
    │   ├── schema.sql         # 建表 + 建索引脚本（幂等）
    │   ├── defaults.js        # 默认分类（8 支出 + 5 收入）与配色
    │   └── seed.js            # 演示数据：demo / 123456，近 3 个月 200+ 笔账单
    ├── middleware/
    │   ├── auth.js            # 解析并校验 JWT，挂载 req.user
    │   ├── validate.js        # zod 校验 body / query / params
    │   └── error.js           # 404 与统一错误处理
    ├── utils/
    │   ├── httpError.js       # 业务异常类（带 HTTP 状态码）
    │   ├── money.js           # 元 ⇄ 分 换算与校验
    │   ├── date.js            # 日期格式化、月份天数等
    │   └── serializers.js     # 数据库行 → 接口字段（金额分转元、驼峰命名）
    ├── controllers/           # auth / user / category / bill / stats
    └── routes/                # 与 controller 一一对应的路由与 zod schema
```

### 4.4 数据库设计

建表脚本见 [`server/src/db/schema.sql`](server/src/db/schema.sql)，服务启动时自动执行（`CREATE TABLE IF NOT EXISTS`，幂等）。

**users 用户表**

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| id | INTEGER | PK, AUTOINCREMENT | 用户 ID |
| username | TEXT | NOT NULL, UNIQUE, NOCASE | 登录名（不区分大小写唯一） |
| password_hash | TEXT | NOT NULL | bcrypt 哈希 |
| nickname | TEXT | NOT NULL, DEFAULT '' | 昵称 |
| month_budget_cents | INTEGER | NOT NULL, ≥ 0, DEFAULT 0 | 月度预算（分），0 表示不设预算 |
| created_at / updated_at | TEXT | 默认本地时间 | 创建 / 更新时间 |

**categories 收支分类表**

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| id | INTEGER | PK, AUTOINCREMENT | 分类 ID |
| user_id | INTEGER | NOT NULL, FK → users(id) ON DELETE CASCADE | 归属用户 |
| name | TEXT | NOT NULL，`UNIQUE(user_id, type, name)` | 分类名（同用户同类型下唯一） |
| type | INTEGER | CHECK IN (1, 2) | 1 收入 / 2 支出 |
| color | TEXT | NOT NULL | 分类主题色 |
| created_at | TEXT | | 创建时间 |

**bills 记账流水表（核心业务表）**

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| id | INTEGER | PK, AUTOINCREMENT | 账单 ID |
| user_id | INTEGER | NOT NULL, FK → users(id) ON DELETE CASCADE | 归属用户 |
| category_id | INTEGER | NOT NULL, FK → categories(id) ON DELETE RESTRICT | 所属分类（被引用时禁止删除） |
| type | INTEGER | CHECK IN (1, 2) | 类型，与所选分类保持一致（由后端强制） |
| amount_cents | INTEGER | NOT NULL, CHECK > 0 | 金额（分），整数存储避免浮点误差 |
| record_date | TEXT | NOT NULL, CHECK GLOB 日期格式 | 记账日期 `YYYY-MM-DD` |
| remark | TEXT | NOT NULL, DEFAULT '' | 备注 |
| created_at / updated_at | TEXT | | 创建 / 更新时间 |

**索引设计**

| 索引 | 字段 | 服务的查询 |
| --- | --- | --- |
| idx_bills_user_date | bills(user_id, record_date DESC, id DESC) | 流水列表默认「最新优先」排序 + 分页 |
| idx_bills_user_type | bills(user_id, type, record_date DESC) | 按收支类型筛选、月度概览聚合 |
| idx_bills_user_category | bills(user_id, category_id, record_date DESC) | 按分类筛选、分类占比统计 |
| idx_categories_user | categories(user_id, type) | 分类页按类型分栏查询 |

> 设计说明：账单表通过 `user_id` 冗余归属字段，使绝大多数查询可以只用「user_id + 日期」一个联合索引完成过滤与排序；所有金额以分为单位的整数参与运算与汇总，彻底规避 `0.1 + 0.2 !== 0.3` 类问题。

### 4.5 接口清单

统一前缀 `/api`，除标注「公开」外均需请求头 `Authorization: Bearer <token>`。

| 模块 | 方法 | 路径 | 说明 |
| --- | --- | --- | --- |
| 健康检查 | GET | `/api/health` | 公开。返回服务状态，可用于部署平台探活 |
| 认证 | POST | `/api/auth/register` | 公开。注册并自动生成默认分类，返回 token 与用户信息 |
| 认证 | POST | `/api/auth/login` | 公开。用户名密码登录，返回 token 与用户信息 |
| 认证 | GET | `/api/auth/me` | 获取当前登录用户信息 |
| 用户 | PUT | `/api/user/profile` | 修改昵称 |
| 用户 | PUT | `/api/user/budget` | 设置月度预算（元，0 表示不设） |
| 用户 | PUT | `/api/user/password` | 校验原密码后修改密码 |
| 分类 | GET | `/api/categories?type=1\|2` | 分类列表（可按类型过滤，附带每个分类的账单数） |
| 分类 | POST | `/api/categories` | 新增分类（名称、类型、颜色） |
| 分类 | PUT | `/api/categories/:id` | 重命名 / 换色（类型不可改；同类型下重名返回 409） |
| 分类 | DELETE | `/api/categories/:id` | 删除分类（有账单引用时返回 409，并提示还有多少笔账单） |
| 账单 | GET | `/api/bills` | 分页列表。参数：`page`、`pageSize`、`type`、`categoryId`、`startDate`、`endDate`、`keyword`、`sort=date_desc\|date_asc\|amount_desc\|amount_asc`；同时返回当前筛选条件下的 `summary`（收入 / 支出 / 结余合计） |
| 账单 | GET | `/api/bills/:id` | 账单详情 |
| 账单 | POST | `/api/bills` | 新增账单（`categoryId`、`amount`、`recordDate`、`remark`；类型由分类决定） |
| 账单 | PUT | `/api/bills/:id` | 修改账单（可更换分类，类型随之同步） |
| 账单 | DELETE | `/api/bills/:id` | 删除账单 |
| 统计 | GET | `/api/stats/overview?year=&month=` | 月度概览：收入、支出、结余、账单数、预算与使用比例 |
| 统计 | GET | `/api/stats/by-category?year=&month=&type=` | 指定月份分类占比（金额、笔数、百分比，默认支出） |
| 统计 | GET | `/api/stats/trend?year=` | 某年 12 个月的收入 / 支出趋势 |
| 统计 | GET | `/api/stats/daily?year=&month=` | 某月每天的支出金额（用于每日支出柱状图） |

请求示例：

```bash
# 登录拿到 token
curl -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"demo","password":"123456"}'

# 带上 token 查询 2026 年 12 月的流水（第 1 页，每页 10 条，关键词「奶茶」）
curl 'http://localhost:3000/api/bills?page=1&pageSize=10&year=2026&month=12&keyword=奶茶' \
  -H 'Authorization: Bearer <token>'
```

---

## 五、快速开始

### 5.1 环境要求

- Node.js **≥ 22 LTS**（22 或 24 均可，推荐 24 LTS），npm ≥ 10；
- 说明：请勿使用 Node 20 及以下版本——数据库驱动 `better-sqlite3` 12.x 的预编译二进制只覆盖 Node 22+，用旧版 Node 会在 Windows 上触发本地编译并因缺少 Visual Studio Build Tools 而失败；
- 无需单独安装数据库：SQLite 由 `better-sqlite3` 内嵌，首次启动自动在 `server/data/` 下建库建表。

### 5.2 本地运行（开发模式）

```bash
# 1. 安装前后端依赖
npm run install:all

# 2. 初始化演示数据（可选，但推荐；生成体验账号 demo / 123456 及近 3 个月账单）
npm run seed

# 3. 启动后端（终端 A），监听 http://localhost:3000
npm run dev:server

# 4. 启动前端开发服务器（终端 B），访问 http://localhost:5173
npm run dev:web
```

> 前端开发服务器已配置代理：`/api/**` → `http://localhost:3000`，因此无需处理跨域。

### 5.3 本地运行（生产模式 / 单服务）

```bash
npm run install:all
npm run build        # 构建前端到 web/dist
npm run seed         # 可选：写入演示数据
cp server/.env.example server/.env   # 按需修改 JWT_SECRET 等
npm start            # 启动后端，同时托管 web/dist
# 浏览器打开 http://localhost:3000
```

### 5.4 体验账号

| 账号 | 密码 | 说明 |
| --- | --- | --- |
| `demo` | `123456` | 昵称「小简」，月预算 2000 元，已生成近 3 个月 259 笔示例账单（以运行 `npm run seed` 当天为基准向前推 3 个月） |

也可以直接点击登录页的「一键填入」，或自行注册新账号（新账号自带 13 个默认分类，数据与 demo 完全隔离）。

### 5.5 运行测试

```bash
npm test
# 等价于：cd server && node --test tests/*.test.js
```

测试使用独立的临时数据库文件，不会影响 `server/data/finance.db`。共 19 项用例：

- 健康检查；注册参数校验；注册成功并自动初始化默认分类；重复用户名返回 409；
- 登录失败 401 / 成功返回 token；未登录与伪造 token 访问受保护接口返回 401；
- 新增账单（类型由分类决定）；金额 ≤ 0、分类不存在等参数校验；
- 列表分页 + 汇总；按类型 / 分类 / 日期范围 / 关键词筛选；
- 修改账单（更换分类时类型同步）；删除账单；
- 统计四接口：月度概览 / 分类占比 / 年度趋势 / 每日支出；
- 修改预算与密码；
- **越权防护 4 项**：B 用户看不到 A 的账单；不能查看 / 修改 / 删除 A 的账单；不能使用 A 的分类记账；不能修改 / 删除 A 的分类；
- 分类管理：新增、重名校验、有账单的分类禁止删除、空分类可删除。

---

## 六、环境变量说明

### 后端 `server/.env`（模板见 [`server/.env.example`](server/.env.example)）

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `3000` | 服务监听端口 |
| `NODE_ENV` | `development` | `production` 时不再使用内置开发密钥，必须显式配置 `JWT_SECRET` |
| `JWT_SECRET` | 开发环境有默认值 | JWT 签名密钥。**生产环境必须设置为足够长的随机串**，如 `openssl rand -hex 32` |
| `JWT_EXPIRES_IN` | `7d` | 登录态有效期 |
| `DB_FILE` | `./data/finance.db` | SQLite 数据库文件路径（相对 `server/` 或绝对路径） |
| `CORS_ORIGIN` | `http://localhost:5173` | 允许跨域的前端地址，多个用英文逗号分隔，`*` 表示不限制；同源单服务部署时可设为实际域名或 `*` |
| `WEB_DIST` | `../web/dist` | 前端构建产物目录，存在时由后端一并托管 |

### 前端 `web/.env.local`（模板见 [`web/.env.example`](web/.env.example)）

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | 前端请求的 API 基础地址。开发环境留空走 Vite 代理；前后端分离部署时填写后端完整地址，例如 `https://api.example.com/api` |

> 仓库仅提交 `.env.example`，真实 `.env`、数据库文件、`node_modules`、构建产物均已写入 `.gitignore`，不会进入版本库。

---

## 七、部署指南

本项目设计为**同源单服务**部署：一个 Node 进程同时提供 `/api/**` 接口与 `web/dist` 静态资源，前面套一层 Nginx 负责静态资源直出与反向代理，只需一个公网 IP 即可上线。以下方式任选其一，配置文件都在 [`deploy/`](deploy/) 目录。

| 方式 | 适用场景 | 配置文件 |
| --- | --- | --- |
| **A. 阿里云 ECS 一键脚本（推荐，本次采用）** | 有阿里云 ECS / 轻量应用服务器，想要「传上去、跑一条命令就上线」 | `deploy/aliyun-deploy.sh`、`deploy/nginx.conf`、`deploy/jianji.service` |
| B. Docker + docker compose | 本机或服务器有 Docker，一条命令启动 | `deploy/Dockerfile`、`deploy/docker-compose.yml` |
| C. Render（免费 PaaS） | 没有云服务器，想推到 GitHub 就上线 | `render.yaml` |
| D. 手动部署（不用脚本） | 想自己一步步敲命令 | `deploy/nginx.conf`、`deploy/jianji.service` |

### 方式 A：阿里云 ECS 一键部署（推荐）

> 完整图文步骤、购买选型、安全组放行、域名与备案说明、故障排查见 **[`docs/阿里云部署指南.md`](docs/阿里云部署指南.md)**。

**部署架构**：`浏览器 → Nginx :80（托管 web/dist 静态资源，/api 反向代理）→ Node/Express :3000（systemd 守护，用户 jianji）→ SQLite 文件 /opt/jianji/server/data/finance.db`

```bash
# 0) 阿里云控制台：ECS 安全组入方向放行 TCP 22 / 80 / 443
# 1) 本地把压缩包传到服务器
scp 01_0120251104_黄锦源_个人收支记账系统.zip root@<服务器公网IP>:/root/

# 2) 登录服务器，解压
ssh root@<服务器公网IP>
cd /root && unzip 01_0120251104_黄锦源_个人收支记账系统.zip && cd personal-finance-tracker

# 3) 一条命令部署（幂等，重复执行 = 更新发版，不会覆盖 .env 和数据库）
sudo bash deploy/aliyun-deploy.sh

# 4) 浏览器访问 http://<服务器公网IP>，体验账号 demo / 123456
```

脚本做的事：安装 Nginx 等基础依赖 → 若本机没有 Node 22+ 则从 npmmirror 国内镜像下载 Node 24 官方二进制并校验 sha256 装到 `/usr/local` → 创建系统用户 `jianji` 并把代码同步到 `/opt/jianji` → 生成 `server/.env`（`NODE_ENV=production` + 随机 `JWT_SECRET`）→ 用 npmmirror 安装依赖（含 better-sqlite3 二进制镜像与本地编译兜底）并 `vite build` → `seed` 写入演示数据 → 写入并启动 `jianji.service` → 写入 Nginx 站点配置（`/etc/nginx/conf.d/jianji.conf`，含静态资源长缓存与 SPA 路由回退）→ 放行系统防火墙 → 本机健康检查。

可选环境变量：`DOMAIN=app.example.com`（绑定域名）、`APP_PORT=3100`（改后端端口）、`SKIP_SEED=1`（不写演示数据）、`APP_DIR=/opt/jianji`（安装目录）。

### 方式 B：Docker

```bash
# 在项目根目录执行；请先把 JWT_SECRET 换成自己的随机串
JWT_SECRET=$(openssl rand -hex 32) docker compose -f deploy/docker-compose.yml up -d --build

# 初始化演示数据（可选）
docker compose -f deploy/docker-compose.yml exec web node server/src/db/seed.js

# 访问 http://服务器IP:3000
```

数据库文件保存在名为 `jianji-data` 的数据卷中，容器重建不会丢失。（说明：当前开发沙箱未安装 Docker，该配置按多阶段构建规范编写，未在本机实际构建验证。）

### 方式 C：Render（免费 PaaS，备选）

1. 把本项目推送到 GitHub；
2. Render 控制台 → **New → Blueprint**，选择仓库，Render 会读取根目录的 [`render.yaml`](render.yaml)（由 `deploy/render.yaml` 复制而来）创建服务；
3. 部署完成后访问分配的 `https://xxx.onrender.com`，打开 `/api/health` 返回 `{"code":0,...,"status":"up"}` 即成功；
4. 进入服务 **Shell** 执行 `npm run seed` 写入演示数据（也可不执行，直接注册新账号使用）。
5. 由于构建阶段 `NODE_ENV=production` 会让 npm 跳过 devDependencies（而 vite 是构建必需），`render.yaml` 的 buildCommand 已显式加上 `--include=dev`；若你手动在 Render 后台配置，请照抄这一行。

注意：Render 免费实例的本地磁盘是临时的，重新部署或长时间无访问休眠重启后 SQLite 数据会重置。课程演示足够用；如需持久化，可在 Render 挂载付费 Disk，并把 `DB_FILE` 指向该磁盘路径（例如 `/var/data/finance.db`）。

### 方式 D：手动部署（云服务器 + Nginx + systemd）

```bash
# 1. 准备 Node 22/24 与 Nginx（Ubuntu 22.04/24.04 为例，也可直接用 deploy/aliyun-deploy.sh 自动安装 Node 24）
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt-get install -y nodejs nginx rsync

# 2. 创建运行用户并把代码放到 /opt/jianji
sudo useradd -r -M -d /opt/jianji -s /sbin/nologin jianji
sudo mkdir -p /opt/jianji && sudo rsync -a --exclude node_modules --exclude web/dist --exclude server/data ./ /opt/jianji/
cd /opt/jianji
sudo npm run install:all && sudo npm run build && sudo npm run seed
sudo cp server/.env.example server/.env    # 编辑：NODE_ENV=production、JWT_SECRET=<openssl rand -hex 32>、CORS_ORIGIN=*
sudo chown -R jianji:jianji /opt/jianji && sudo chmod 600 server/.env

# 3. 注册 systemd 服务（按需把 ExecStart 的 node 路径改成 `which node` 的结果）
sudo cp deploy/jianji.service /etc/systemd/system/jianji.service
sudo systemctl daemon-reload && sudo systemctl enable --now jianji
curl -s http://127.0.0.1:3000/api/health

# 4. 配置 Nginx（静态资源直出 + /api 反向代理）
sudo cp deploy/nginx.conf /etc/nginx/sites-available/jianji
# 编辑其中的 server_name 与 root 路径后：
sudo ln -sf /etc/nginx/sites-available/jianji /etc/nginx/sites-enabled/jianji
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

# 5. 可选：HTTPS（Let's Encrypt）
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

### 上线自检清单

- [ ] `curl http://<域名或IP>/api/health` 返回 `{"code":0,...,"status":"up"}`
- [ ] 浏览器打开首页能看到登录页，用 `demo / 123456` 或新注册账号登录成功
- [ ] 新增 / 编辑 / 删除一笔账单，刷新页面后数据仍在
- [ ] 直接刷新 `/bills`、`/stats` 等地址不出现 404（SPA 回退生效）
- [ ] 在手机上（或浏览器开发者工具 390×844 视口）检查底部 Tab 栏、底部抽屉弹窗与图表显示正常
- [ ] `NODE_ENV=production` 且 `JWT_SECRET` 为随机长串（`/opt/jianji/server/.env` 权限 600）
- [ ] 数据库中无明文密码（`users.password_hash` 为 bcrypt 哈希）
- [ ] 阿里云安全组入方向仅按需放行端口（22 建议限制来源 IP）

---

## 八、项目亮点与不足

**亮点**

1. **完整性**：注册登录 → 鉴权 → CRUD → 搜索分页 → 聚合统计 → 图表可视化 → 个人设置，闭环业务而非玩具 Demo；
2. **工程化分层**：前端 api / stores / composables / components / views 职责清晰；后端 routes / middleware / controllers / db 分层，zod 统一入参校验，错误处理集中；
3. **正确性保障**：金额全程「分」整数运算；越权访问有 4 项专项测试；19 项接口测试一条命令跑完；
4. **体验细节**：移动端不是简单缩放——底部 Tab、悬浮记账按钮、底部抽屉弹窗、图表自适应都是单独设计的；
5. **可运维**：阿里云 ECS 一键部署脚本（Node 国内镜像、npmmirror 依赖源、systemd 守护、Nginx 反代与缓存、健康检查）、优雅退出，另有 Docker / Render 现成配置。

**不足与后续可扩展方向**

- SQLite 适合单实例、小规模并发；若多用户高并发可平滑迁移到 PostgreSQL / MySQL（仅需替换 `db/index.js` 与少量 SQL 方言）；
- 免费 PaaS 的临时磁盘会导致数据重置，生产使用需挂载持久化磁盘；
- 可继续扩展：账单导出 CSV / Excel、周期性账单（房租、订阅）、多账本、预算超支提醒、深色模式。

---

## 九、课程提交说明

- 压缩包命名：`序号_学号_姓名_个人收支记账系统.zip`（序号以班级名单为准）；
- 压缩包内容：源码（`server/`、`web/`、`deploy/`、`docs/`、根目录脚本与配置），**不包含** `node_modules/`、`web/dist/`、`server/data/*.db`、`.env`、`.git/`；
- 解压后按「五、快速开始」执行 `npm run install:all && npm run seed && npm run build && npm start` 即可在本机复现；
- 答辩材料见 [`docs/答辩提纲.md`](docs/答辩提纲.md)（10 分钟线上答辩的逐段讲稿、演示脚本与问答准备）。

---

## 十、常见问题（FAQ）

**Q1：`npm install` 时 better-sqlite3 报 `prebuild-install warn install No prebuilt binaries found` 并尝试 node-gyp 编译失败？**
A：这是「Node 版本太新 + 依赖版本太旧」导致的：本项目已把 `better-sqlite3` 升级到 12.11.x，官方预编译二进制覆盖 Node 22 / 24 / 25 / 26。请先确认 `node -v` 是 **v22 或 v24**；如果是 v20 及以下请升级 Node。若用的是旧版压缩包（依赖还是 11.x）且不想重新下载，可在项目根目录执行 `npm install better-sqlite3@^12.11.1 --prefix server` 后继续。
另外：若网络访问不了 GitHub Releases，可执行 `npm config set registry https://registry.npmmirror.com`（阿里云 ECS 部署脚本已内置国内源与二进制镜像）；实在需要本地编译时，Ubuntu 需 `sudo apt-get install -y python3 make g++`，Windows 需安装 Visual Studio Build Tools 的「使用 C++ 的桌面开发」工作负载。

**Q2：页面刷新后 404？**
A：请通过 `npm start`（后端托管模式）访问 3000 端口；若用 Nginx 托管静态资源，需要 `try_files $uri $uri/ /index.html;`（见 `deploy/nginx.conf`）。

**Q3：忘记密码怎么办？**
A：当前版本未接入邮箱 / 短信找回。可删除 `server/data/finance.db` 后重新 `npm run seed` 重置演示环境；正式用户可在「我的 → 修改密码」中修改。

**Q4：为什么演示数据每次不一样？**
A：演示数据以运行 `npm run seed` 的当天为基准，向前生成 3 个月，保证任何时候打开系统都能看到「本月」的数据；伪随机数种子固定，数据风格稳定。