# Diulire.AI · AI 解读站（全栈 Monorepo）

基于 Monorepo 架构完整复刻 `xiaohu.ai` 产品形态与编辑部视觉美学的 **Diulire.AI**，按端拆分为 **Web 前端**、**Admin 管理后台**、**Server 服务端后端** 以及前后端共享类型包 **Shared**，全部在一个 Git 仓库下统一管理。

## 工程目录结构

```text
diulire.ai/
├── package.json              # npm workspaces 根配置与一键启动/构建脚本
├── packages/
│   └── shared/               # @diulire/shared：前后端共享 TypeScript 类型与分类常量
└── apps/
    ├── server/               # @diulire/server：Node.js + Express 5 + TypeScript + SQLite (node:sqlite) + JWT
    ├── web/                  # @diulire/web：React 19 + Vite + TypeScript + Vanilla CSS（读者主站）
    └── admin/                # @diulire/admin：React 19 + Vite + TypeScript + Vanilla CSS（内容与运营后台）
```

## 核心功能模块

### 1. Web 前端 (`apps/web`, 默认端口 `5173`)
- **今天 (`/`)**：可折叠左侧栏 (`⌘\`)、`⌘K` 全局搜索/提问面板、深浅色与跟随系统主题、今日头条精选、每日 AI 日报 5 件事、最新双人播客条、最新解读列表、周报封面、专题路线、企业 AI 化 FDE 与 Diulire 出品展示。
- **AI 解读 (`/jiedu` & `/article/:slug`)**：分类筛选、「按时间 / 按栏目」视图切换；详情页支持 **`Aa` 4 种阅读底色与字号调节**、**原文中英逐段对照**、**全文 Markdown 一键复制/下载**、**收藏**、**划词记笔记**。
- **我的日报 (`/daily`)**：按日期切换，结构化呈现「一句话 / 关键数字 / 对谁有用 / 原文出处」。
- **Diulire 周报 (`/weekly`)**：封面故事、本周必读 Top 3、可交互「本周节奏」分类色块矩阵、内容线分组与往期归档。
- **专题 (`/topics`)**：系统化学习路线卡片与分步阅读清单。
- **播客 (`/podcast`)**：双人播客单集列表、RSS 订阅源一键复制、跨页面持续悬浮的全局迷你播放器。
- **教程与课程 (`/tutorials`)** & **灵感库 (`/inspirations`)**：自研系列课、按目标检索、「以前 vs 现在这样」对比卡片与会员完整拆解。
- **问 Diulire (`/ask`)**：基于站内 SQLite 解读库进行带编号出处 `[1] [2]` 的检索式问答，支持点击直达原文。
- **书架 (`/shelf`)**：收藏、已读记录、划线笔记跨设备同步与 `.md` 一键导出。
- **Diulire 出品 (`/studio`)** & **企业 AI 化 (`/enterprise`)**：自研应用矩阵、应用分发流程与真实直连数据库的预约/提交表单。
- **会员计划 (`/membership`)**：免费 / 月度 / 年度方案对比、一键体验升级与激活码兑换（演示激活码：`DIULIRE2026`）。

### 2. Admin 管理后台 (`apps/admin`, 默认端口 `5174`)
- **运营数据概览**：KPI 指标卡、分类分布条形图、最新工单与近期解读。
- **AI 解读管理**：搜索、分类/状态筛选、Markdown 编辑器、一键设为今日头条、发布/草稿切换与删除。
- **每日日报管理**：按日期新增/编辑日报，动态增删结构化日报条目。
- **周报与专题管理**：快速发布新一期周报、创建与维护系统学习专题。
- **播客 · 灵感库 · Diulire 出品管理**：统一增删与会员权限配置。
- **运营管理**：企业/合作工单状态流转、用户角色与会员等级管理、邮件订阅列表 + CSV 导出、全站基础配置（实时生效）。

### 3. Server 服务端后端 (`apps/server`, 默认端口 `4000`)
- 使用 Node 22 原生内置 `node:sqlite`，零 C++ 编译依赖，自动建表并初始化丰富种子数据（`apps/server/data/diulire.db`）。
- 完整 REST API + JWT 鉴权 + 角色权限控制 + `/rss.xml` 与 `/podcast.xml` 动态订阅源生成。

## 快速开始

### 环境要求
- Node.js `>= 22.5`（内置 `node:sqlite`）

### 安装与一键启动

```bash
# 1. 安装所有 workspace 依赖
npm install

# 2. 构建共享类型包
npm --workspace=@diulire/shared run build

# 3. 一键同时启动 Server (4000) + Web (5173) + Admin (5174)
npm run dev
```

也可以按端单独启动：

```bash
npm run dev:server   # 后端 API: http://localhost:4000
npm run dev:web      # Web 前端: http://localhost:5173
npm run dev:admin    # Admin 后台: http://localhost:5174
```

重置初始化种子数据：

```bash
npm run seed
```

### 默认演示账号

| 角色 | 邮箱 | 密码 | 权限 |
| --- | --- | --- | --- |
| 管理员 | `admin@diulire.ai` | `admin123456` | Admin 后台 + Web 年度会员 |
| 年度会员 | `member@diulire.ai` | `member123456` | Web 年度会员全权益 |
| 免费读者 | `reader@diulire.ai` | `reader123456` | Web 免费账号（可用激活码 `DIULIRE2026` 升级） |

### Google 账号登录配置

项目已集成 **Google Identity Services (GIS) + 后端 ID Token 验签**：

1. 在 [Google Cloud Console](https://console.cloud.google.com/apis/credentials) 创建 **OAuth 2.0 Client ID**（应用类型选 **Web application**）。
2. 在 **Authorized JavaScript origins** 中添加：
   - `http://localhost:5173`
   - `http://localhost:5174`（如需在 Admin 后台使用 Google 登录）
3. 在仓库根目录复制 `.env.example` 为 `.env` 并填入 `GOOGLE_CLIENT_ID`：
   ```bash
   cp .env.example .env
   # 编辑 .env，设置 GOOGLE_CLIENT_ID=你的客户端ID.apps.googleusercontent.com
   ```
4. 重启 `npm run dev` 即可在登录/注册弹窗中一键使用 Google 账号授权登录。
