# Campaign Engine

类似 Galxe Lite 的任务积分平台。用户连接钱包、完成链上和社交任务、邀请好友赚取积分。

## 技术栈

- **后端**: Node.js + Express + TypeScript + Prisma + MySQL
- **前端**: React + TypeScript + Tailwind CSS + Wagmi (钱包连接)

## 快速开始

### 1. 配置数据库

```bash
# 创建 MySQL 数据库
create database campaign_engine;
```

复制 `.env.example` 为 `.env`，修改数据库连接：

```
DATABASE_URL="mysql://username:password@localhost:3306/campaign_engine"
```

### 2. 启动后端

```bash
cd backend
npm install
npx prisma migrate dev --name init
npx prisma generate
npm run db:seed
npm run dev
```

后端运行在 `http://localhost:3001`

### 3. 启动前端

```bash
cd frontend
npm install
npm run dev
```

前端运行在 `http://localhost:3000`

## 功能模块

### 用户端
- 钱包连接（MetaMask / WalletConnect）
- 任务中心（链上任务、社交任务、钱包任务）
- 积分排行榜
- 邀请好友（Referral）

### 管理后台
- 仪表盘数据统计
- 用户管理（搜索、积分调整）
- 活动管理（CRUD、状态控制）
- 任务管理（CRUD、类型配置）

## 默认账号

- 管理后台：`admin` / `admin123`

## API 文档

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/users/nonce` | POST | 获取签名 nonce |
| `/api/users/auth` | POST | 钱包认证登录 |
| `/api/users/me` | GET | 当前用户信息 |
| `/api/users/leaderboard` | GET | 积分排行榜 |
| `/api/tasks` | GET | 任务列表 |
| `/api/tasks/my-tasks` | GET | 我的任务 |
| `/api/tasks/:id/complete` | POST | 完成任务 |
| `/api/campaigns` | GET | 活动列表 |
| `/api/referrals/my-code` | GET | 我的邀请码 |
| `/api/referrals/claim` | POST | 兑换邀请码 |
| `/api/admin/login` | POST | 管理员登录 |
| `/api/admin/users` | GET | 用户列表（管理） |
| `/api/stats/dashboard` | GET | 仪表盘统计 |
