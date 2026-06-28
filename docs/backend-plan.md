# 个人博客后端架构计划

## 目标

将当前纯前端博客升级为完整的前后端系统，部署到服务器上公开访问。

核心需求：
- **权限管理**：只有站长本人能登录、发文章、编辑、删除
- **数据持久化**：文章存储在服务器端，不再依赖浏览器 localStorage
- **Markdown 文件存储**：每篇文章一个 `.md` 文件，便于备份和迁移
- **图片上传**：支持本地上传图片，不再只能贴网络 URL

---

## 技术栈

| 层面 | 选择 | 理由 |
|------|------|------|
| 运行时 | **Node.js 18+** | 跟前端同语言，生态丰富 |
| 框架 | **Express** | 轻量、灵活、社区成熟 |
| 认证 | **JWT** (jsonwebtoken) | 无状态，适合 REST API |
| 密码 | **bcryptjs** | 哈希存储，纯 JS 实现无编译依赖 |
| 文件上传 | **multer** | Express 标准中间件 |
| 存储 | **文件系统**（.md + JSON） | 无需数据库，Git 友好，可直接备份 |
| 反向代理 | **Apache**（或 nginx） | 静态文件 + API 代理 |

> **不用数据库的理由**：个人博客文章量小，`.md` 文件可以直接用 Git 版本管理，换服务器只需拷贝文件夹。JSON 索引文件（几十 KB）足够快。

---

## 项目结构（升级后）

```
myblogs/
├── server.js              # Express 入口
├── package.json
├── .env                   # 环境变量（JWT_SECRET, ADMIN_PASSWORD 等）
├── data/
│   ├── posts/
│   │   ├── index.json     # 文章元数据索引
│   │   └── {id}.md        # 每篇文章一个 Markdown 文件
│   └── profile.json       # 站长个人信息
├── public/                # 前端静态文件（现有的 HTML/CSS/JS）
│   ├── index.html
│   ├── post.html
│   ├── editor.html
│   ├── login.html         # 🆕 登录页
│   ├── projects.html
│   ├── info.html
│   ├── css/
│   ├── js/
│   └── uploads/           # 🆕 上传的图片
├── middleware/
│   └── auth.js            # JWT 验证中间件
└── routes/
    ├── auth.js            # 登录路由
    ├── posts.js           # 文章 CRUD 路由
    ├── upload.js           # 文件上传路由
    └── profile.js          # 个人信息路由
```

---

## API 设计

全部返回 JSON，写操作需携带 `Authorization: Bearer <token>` 头。

### 认证

| 方法 | 路径 | 说明 |
|------|------|------|
| `POST` | `/api/auth/login` | 登录，Body: `{ password }` → 返回 `{ token }` |
| `GET` | `/api/auth/check` | 检查 token 是否有效 |

### 文章

| 方法 | 路径 | 说明 |
|------|------|------|
| `GET` | `/api/posts` | 文章列表（不含正文，仅元数据 + 摘要） |
| `GET` | `/api/posts/:id` | 单篇文章（含完整正文） |
| `POST` | `/api/posts` | 新建文章（需登录），Body: `{ title, tags, content }` |
| `PUT` | `/api/posts/:id` | 更新文章（需登录） |
| `DELETE` | `/api/posts/:id` | 删除文章（需登录） |

### 上传

| 方法 | 路径 | 说明 |
|------|------|------|
| `POST` | `/api/upload` | 上传图片（需登录），FormData，返回 `{ url }` |

### 个人信息

| 方法 | 路径 | 说明 |
|------|------|------|
| `GET` | `/api/profile` | 获取站长信息 |
| `PUT` | `/api/profile` | 更新站长信息（需登录） |

---

## 数据文件格式

### `data/posts/index.json`
```json
[
  {
    "id": "m5n3k2abc",
    "title": "文章标题",
    "tags": ["技术", "前端"],
    "createdAt": "2026-06-28T10:30:00.000Z",
    "updatedAt": "2026-06-28T10:30:00.000Z"
  }
]
```

### `data/posts/{id}.md`
```
---
title: 文章标题
tags: 技术, 前端
createdAt: 2026-06-28T10:30:00.000Z
updatedAt: 2026-06-28T10:30:00.000Z
---

## 正文内容

Markdown 正文...
```

文章文件用 frontmatter 存储元数据，正文直接是 Markdown。这样的好处是：
- 文件可以直接用任何 Markdown 编辑器打开阅读
- Git diff 清晰可读
- 备份即拷贝文件夹

---

## 前端改动清单

目前前端直接用 `localStorage`，需要全部改为 HTTP API 调用。

| 改动 | 说明 |
|------|------|
| 新增 `login.html` | 密码输入页，登录成功存 token 到 `localStorage` |
| 新增 `js/api.js` | 封装 fetch 调用，统一处理 token 和错误 |
| 改造 `js/main.js` | `getAllPosts()` → `GET /api/posts`，`createPost()` → `POST /api/posts`，以此类推 |
| 改造 `editor.html` | 图片插入支持本地上传（先上传到服务器，拿回 URL 再插入） |
| 改造所有页面 | 未登录时隐藏编辑/删除按钮，点击写文章跳转登录 |
| 导航栏 | 已登录显示「写文章」「退出」，未登录只显示「主页」「项目」「信息」 |

---

## 实施步骤（建议顺序）

### 第一阶段：后端骨架（约 2-3 小时）
1. `npm init`，安装 express、jsonwebtoken、bcryptjs、multer
2. 编写 `server.js`：静态文件服务 + API 路由挂载
3. 编写 `routes/auth.js`：登录接口
4. 编写 `middleware/auth.js`：JWT 验证
5. 编写 `.env` 配置（JWT_SECRET、ADMIN_PASSWORD_HASH）

### 第二阶段：文章 API（约 2 小时）
6. 编写 `routes/posts.js`：CRUD 接口，读写 `data/posts/`
7. 编写 `routes/profile.js`：读写 `data/profile.json`
8. 编写 `routes/upload.js`：multer 接收图片

### 第三阶段：前端改造（约 3-4 小时）
9. 创建 `js/api.js`：统一 API 调用层
10. 改造 `js/main.js`：替换所有 localStorage 调用
11. 创建 `login.html`：登录页面
12. 改造导航栏：根据登录状态显示不同按钮
13. 改造图片插入：支持本地上传

### 第四阶段：部署（约 1 小时）
14. 配置 Apache 反向代理（启用 `mod_proxy` / `mod_proxy_http`）
15. 使用 pm2 守护 Node 进程
16. 配置 HTTPS（Let's Encrypt，Apache 可用 `mod_ssl` + certbot）

**Apache 虚拟主机参考配置：**
```apache
<VirtualHost *:80>
    ServerName your-domain.com
    # 静态文件直接由 Apache 处理
    DocumentRoot /var/www/myblogs/public
    # API 请求反向代理到 Node.js
    ProxyPass /api/ http://127.0.0.1:3000/api/
    ProxyPassReverse /api/ http://127.0.0.1:3000/api/
    # 上传文件大小限制（10MB）
    LimitRequestBody 10485760
</VirtualHost>
```

> Apache 需启用模块：`a2enmod proxy proxy_http`

---

## 安全要点

- 密码使用 bcrypt 哈希存储，明文绝不落盘
- JWT 有效期设为 7 天，过期需重新登录
- 所有写操作 API 必须经过 `auth` 中间件验证
- 上传文件限制：仅允许图片类型（jpg/png/gif/webp），最大 5MB
- Apache 层设置 `LimitRequestBody` 限制上传大小
- `.env` 文件加入 `.gitignore`，不提交到版本库

---

## 扩展可能（以后再做）

- 评论系统（需要额外的数据存储 + 防 spam）
- RSS 订阅
- 文章搜索
- 草稿功能
- 标签聚合页
