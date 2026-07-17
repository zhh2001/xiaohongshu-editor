# 小红书网页版笔记编辑器 — MVP 设计方案

> **MVP 铁律**：只做最小闭环。边界模糊时立刻停下来问，不要猜。不要过度设计。

---

## 1. MVP 范围（只做这些）

| 模块 | 功能 | 说明 |
| ------ | ------ | ------ |
| 笔记编辑 | 标题 + 富文本正文 | 加粗、斜体、emoji、换行，不做更复杂的排版 |
| 图片管理 | 上传、拖拽排序、删除、设封面 | 图片存本地文件系统 |
| 文生图 | 输入提示词 → 生成 → 插入笔记 | 同步调用 AI API，一次生成 1-4 张 |
| 草稿保存 | 手动保存 / 加载草稿列表 | SQLite 存储，先不做自动保存 |

### 明确不做（放在后续迭代）

- ❌ 话题标签、@提及、地点选择
- ❌ 移动端预览
- ❌ 发布流程
- ❌ 用户登录/注册
- ❌ 图片裁剪/滤镜/贴纸
- ❌ 笔记模板
- ❌ 内容审核（AI 安全先手工保证）
- ❌ PWA / 离线支持
- ❌ Docker 容器化

---

## 2. 页面布局（唯一页面）

```txt
┌─────────────────────────────────────────────────────────┐
│  Top Bar:  小红书笔记编辑器  |  [草稿箱]  [保存草稿]       │
├─────────────────────────────────────────────────────────┤
│                                                         │
│   ┌──────────────────────┐                              │
│   │  封面图 (第一张图片)  │                              │
│   │  [点击上传/拖拽]      │                              │
│   └──────────────────────┘                              │
│                                                         │
│   ┌──────────────────────────────────────────────────┐  │
│   │  标题：请输入笔记标题...                           │  │
│   └──────────────────────────────────────────────────┘  │
│                                                         │
│   ┌──────────────────────────────────────────────────┐  │
│   │  正文 (富文本编辑区)                              │  │
│   │  [B] [I] [Emoji] ...                             │  │
│   │                                                  │  │
│   │  开始写你的笔记内容...                             │  │
│   │                                                  │  │
│   └──────────────────────────────────────────────────┘  │
│                                                         │
│   ┌─ 图片区 ─────────────────────────────────────────┐  │
│   │  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐             │  │
│   │  │ 图1  │ │ 图2  │ │ 图3  │ │  +   │              │  │
│   │  │ 封面 │ │      │ │      │ │ 上传  │             │  │
│   │  └──────┘ └──────┘ └──────┘ └──────┘             │  │
│   │  (支持拖拽排序，悬停显示删除/设封面按钮)            │  │
│   └──────────────────────────────────────────────────┘  │
│                                                         │
│   ┌─ AI 生图 ────────────────────────────────────────┐  │
│   │  [输入提示词描述想要的图片...]                     │  │
│   │  比例: [3:4] [1:1] [4:3]   数量: [1] [2] [4]     │  │
│   │  [生成图片] (loading 时显示进度/骨架)              │  │
│   │                                                  │  │
│   │  生成结果:                                        │  │
│   │  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐             │  │
│   │  │ 结果1│ │ 结果2 │ │ 结果3│ │ 结果4 │            │  │
│   │  │[插入]│ │[插入] │ │[插入]│ │[插入] │            │  │
│   │  └──────┘ └──────┘ └──────┘ └──────┘             │  │
│   └──────────────────────────────────────────────────┘  │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

## 3. 技术方案（MVP 极简版）

### 3.1 总体架构

```txt
┌──────────────────────┐     ┌──────────────────────────┐
│   Frontend           │     │    Backend               │
│   Vite + React + TS  │────>│    FastAPI (Python 3.11) │
│   localhost:5173     │     │    localhost:8000        │
└──────────────────────┘     └─────────┬────────────────┘
                                       │
                            ┌──────────┴─────────┐
                            │                    │
                     ┌──────┴──────┐    ┌────────┴────────┐
                     │   SQLite    │    │  本地文件系统    │
                     │  (笔记数据)  │    │  uploads/(图片) │
                     └─────────────┘    └─────────────────┘
                                       │
                            ┌──────────┴──────────┐
                            │   通义万相 API       │
                            │  (文生图)            │
                            └─────────────────────┘
```

### 3.2 前端技术栈

| 技术 | 选型 | 理由 |
| ------ | ------ | ------ |
| 构建工具 | **Vite** | 秒级冷启动，零配置，比 Next.js 更轻 |
| 框架 | **React 18 + TypeScript** | 生态最大，团队成员最熟悉 |
| 路由 | **React Router v6** | MVP 只有 2-3 个页面，不需要 Next.js |
| 富文本 | **Tiptap** | 基于 ProseMirror，开箱即用，中文支持好 |
| 状态管理 | **Zustand** | 轻量，TS 友好 |
| 样式 | **TailwindCSS** | 开发快，不用写 CSS 文件 |
| HTTP | **fetch 封装** 或 **axios** | MVP 不需要 TanStack Query |
| 拖拽 | **@dnd-kit/core** | 图片排序用 |
| 表单校验 | **Zod** | 运行时类型校验 |

### 3.3 后端技术栈

| 技术 | 选型 | 理由 |
| ------ | ------ | ------ |
| 语言 | **Python 3.11+** | — |
| 框架 | **FastAPI** | 快、自动生成 Swagger 文档、类型安全(Pydantic) |
| ORM | **SQLAlchemy 2.0** (async) | Python 生态标准 |
| 数据库 | **SQLite** | 零配置，MVP 单机够用，文件即数据库 |
| 图片存储 | **本地文件系统** (`uploads/`) | 零配置，FastAPI StaticFiles 直接 serve |
| AI SDK | **httpx** 调通义万相 API | 不引入第三方 SDK，直接 HTTP 调用 |
| 环境管理 | **python-dotenv** | `.env` 管理 API Key 等 |
| 包管理 | **poetry** 或 **pip + venv** | 看团队偏好，推荐 poetry |

### 3.4 文生图方案

MVP 只对接一个 Provider：**通义万相（阿里云）**。
理由：国内直连、中文提示词效果好、有免费额度、API 简单。

参数极简：

```python
# 前端传给后端的参数
{
  "prompt": "一只橘猫在窗台上晒太阳，温暖光线，小红书风格",
  "aspect_ratio": "3:4",     # 可选 1:1 / 3:4 / 4:3 / 9:16
  "count": 4                 # 1-4 张
}
```

流程：前端 POST → 后端同步调用通义万相 API → 等待返回（5-15 秒）→ 返回图片 URL 列表。

> **MVP 不做异步**：生成期间前端显示 loading 状态即可。如果 15 秒内没返回就超时报错。不要引入任务队列。

---

## 4. 数据模型

### 4.1 SQLite 表结构（SQLAlchemy models）

```python
# 笔记表
class Note(Base):
    __tablename__ = "notes"

    id: str          # UUID，主键
    title: str       # 标题
    content: str     # Tiptap 输出的 JSON 字符串（富文本内容）
    cover_image_id: str | None  # 封面图 ID（指向 images 表的某条记录）
    created_at: datetime
    updated_at: datetime

# 图片表
class Image(Base):
    __tablename__ = "images"

    id: str           # UUID，主键
    note_id: str      # 外键 → notes.id
    filename: str     # 服务器上的文件名（如 uuid.png）
    original_name: str# 原始文件名
    sort_order: int   # 排序序号（0, 1, 2, ...）
    is_ai_generated: bool  # 是否 AI 生成
    ai_prompt: str | None  # AI 生成时的提示词
    width: int | None
    height: int | None
    created_at: datetime
```

### 4.2 API 设计（只有 6 个端点）

```txt
# 笔记
POST   /api/notes               # 创建新笔记 → 返回 { id, title, ... }
GET    /api/notes                # 笔记列表（草稿箱）→ 返回 [{ id, title, updated_at }]
GET    /api/notes/{id}           # 获取单个笔记详情（含图片列表）
PUT    /api/notes/{id}           # 更新笔记（标题、正文、封面图 ID）
DELETE /api/notes/{id}           # 删除笔记（级联删除关联图片文件）

# 图片
POST   /api/notes/{id}/images    # 上传图片（multipart/form-data）→ 返回 Image 对象
DELETE /api/notes/{id}/images/{image_id}  # 删除单张图片
PUT    /api/notes/{id}/images/reorder     # 重新排序 { "image_ids": ["id3","id1","id2"] }

# 文生图
POST   /api/ai/generate          # { "prompt": "...", "aspect_ratio": "3:4", "count": 4 }
                                 # → 返回 { "images": [{ "url": "...", "width": ..., "height": ... }] }
```

响应格式统一：

```json
// 成功
{ "data": { ... } }

// 错误
{ "error": { "code": "NOTE_NOT_FOUND", "message": "笔记不存在" } }
```

---

## 5. 项目结构

```txt
xiaohongshu-editor/
├── AGENTS.md                    # 开发纪律
├── DESIGN.md                    # 本文件
│
├── frontend/                    # 前端 (Vite + React + TS)
│   ├── index.html
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── tailwind.config.js
│   ├── package.json
│   └── src/
│       ├── main.tsx             # 入口
│       ├── App.tsx              # 路由
│       ├── pages/
│       │   ├── EditorPage.tsx   # 编辑器主页（核心页面）
│       │   └── DraftListPage.tsx# 草稿箱列表
│       ├── components/
│       │   ├── TitleInput.tsx        # 标题输入
│       │   ├── RichTextEditor.tsx    # Tiptap 富文本编辑器
│       │   ├── ImageGrid.tsx         # 图片网格（含拖拽排序）
│       │   ├── ImageCard.tsx         # 单张图片卡片
│       │   ├── AIImagePanel.tsx      # AI 生图面板
│       │   └── SaveButton.tsx        # 保存按钮
│       ├── stores/
│       │   └── useEditorStore.ts     # Zustand 编辑器状态
│       ├── api/
│       │   └── client.ts             # fetch 封装（base URL 配置）
│       ├── types/
│       │   └── index.ts              # 共享类型定义
│       └── lib/
│           └── constants.ts          # 常量（图片数量上限、比例选项等）
│
├── backend/                     # 后端 (FastAPI + Python)
│   ├── requirements.txt         # 或 pyproject.toml (poetry)
│   ├── .env.example             # 环境变量模板
│   ├── main.py                  # FastAPI 应用入口
│   ├── database.py              # SQLAlchemy engine + session
│   ├── models.py                # ORM 模型 (Note, Image)
│   ├── schemas.py               # Pydantic 请求/响应模型
│   ├── routers/
│   │   ├── notes.py             # /api/notes/* 路由
│   │   ├── images.py            # /api/notes/{id}/images/* 路由
│   │   └── ai.py                # /api/ai/generate 路由
│   ├── services/
│   │   ├── note_service.py      # 笔记业务逻辑
│   │   ├── image_service.py     # 图片处理逻辑
│   │   └── ai_service.py        # 通义万相 API 调用
│   └── uploads/                 # 图片存储目录（gitignore）
│
└── .gitignore
```

### 为什么是这个结构而不是 Monorepo？

- MVP 只有前后端两个东西，不需要 Turborepo / pnpm workspace
- 前端 `npm/pnpm dev`，后端 `uvicorn main:app --reload`，各跑各的
- 等规模上来再拆不迟

---

## 6. 关键交互细节

### 6.1 创建 / 编辑笔记的入口

- 首页路由 `/` → 自动创建新笔记（POST `/api/notes` 拿到 note id）→ 进入编辑器
- 草稿箱路由 `/drafts` → 展示已有笔记列表 → 点击进入编辑（`/editor/:id` 路由）

### 6.2 图片上传流程

1. 用户点击图片区的"+"按钮或拖拽图片到图片区
2. 前端校验：类型（jpg/png/webp）、大小（< 20MB）
3. 前端压缩（`browser-image-compression`，压缩到 2MB 以内）
4. POST `/api/notes/{id}/images`（multipart/form-data）
5. 后端保存文件到 `uploads/` 目录，文件名用 UUID
6. 后端在 Image 表中插入记录，sort_order = 当前最大 + 1
7. 返回 Image 对象给前端
8. 前端插入图片列表

### 6.3 图片排序流程

1. 用户在 ImageGrid 中拖拽图片
2. 前端立即乐观更新本地顺序（用 @dnd-kit 的 onDragEnd）
3. 前端调用 PUT `/api/notes/{id}/images/reorder`，传新的 image_ids 顺序
4. 后端更新所有涉及图片的 sort_order
5. 如果请求失败，回滚本地顺序

### 6.4 文生图流程

1. 用户在 AI 生图面板输入提示词
2. 选择比例（默认 3:4）和数量（默认 2）
3. 点击"生成"，前端显示 loading 状态（骨架屏 / spinner）
4. POST `/api/ai/generate`
5. 后端调用通义万相 API，同步等待结果（设置 30s 超时）
6. 返回图片 URL 列表（通义万相返回的是临时 URL，后端需下载到本地 `uploads/`）
7. 前端展示生成结果缩略图
8. 用户点击某张图的"插入"按钮
9. 前端将该图片保存为笔记图片（调 POST `/api/notes/{id}/images`，但传的是 URL 而非文件）

> **疑问点（停下来问）**：
>
> - 第 6 步：AI 返回的是临时 URL 还是 base64？需要先验证通义万相 API 的返回格式。如果是临时 URL 有有效期，后端需要立刻下载到本地。
> - 第 9 步："插入" = 从 URL 下载还是直接引用？建议后端提供一个 `POST /api/notes/{id}/images/from-url` 接口，由后端下载。

### 6.5 草稿保存流程

1. 用户点"保存草稿"按钮
2. 前端收集当前所有状态（标题、JSON 正文、图片列表、封面图 ID）
3. PUT `/api/notes/{id}` 全量更新
4. 后端更新 `notes` 表
5. 返回成功，前端显示"已保存"提示（toast）

### 6.6 草稿箱流程

1. 用户点"草稿箱"
2. 前端跳转 `/drafts`，GET `/api/notes` 获取列表
3. 展示卡片列表（封面缩略图 + 标题 + 更新时间）
4. 点击某条 → 跳转 `/editor/:id`
5. GET `/api/notes/{id}` 获取详情 → 填充编辑器

---

## 7. 本地开发启动

### 7.1 环境准备

```bash
# 1. 克隆项目
git clone ...
cd xiaohongshu-editor

# 2. 后端
cd backend
python -m venv venv
source venv/bin/activate       # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env           # 编辑 .env，填入通义万相 API Key
uvicorn main:app --reload --port 8000

# 3. 前端（新终端）
cd frontend
pnpm install                   # 或 npm install
pnpm dev                       # 默认 localhost:5173
```

### 7.2 .env 示例

```bash
# backend/.env
DATABASE_URL=sqlite:///./data.db
AI_API_KEY=your_tongyi_wanxiang_api_key
AI_API_ENDPOINT=https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis
UPLOAD_DIR=./uploads
```

---

## 8. 待澄清的问题（启动前必须回答）

这些是设计时发现的模糊点，**必须在写第一行代码之前问清楚**：

1. **文生图 API**：确定用通义万相吗？还是 OpenAI DALL·E？需要知道具体 API endpoint 和返回格式。
2. **单用户还是多用户**？MVP 要不要登录？如果不做登录，数据就是"所有人的笔记混在一起"，这 OK 吗？
3. **图片存储**：本地 `uploads/` 目录够吗？还是必须上 OSS？本地文件系统意味着：重启后图片还在，但不能多实例部署。
4. **前端路由**：编辑器是单页面还是 `/editor/:id` 路由？草稿箱要不要单独页面？
5. **富文本复杂度**：Tiptap 开箱即用够吗？还是需要自定义节点（如内嵌图片）？建议 MVP 正文和图片区分开——正文纯文字，图片在下方独立区域。

---

## 9. 实施步骤（建议顺序）

| 步骤 | 内容 | 预估 |
| ------ | ------ | ------ |
| 1 | 搭后端骨架：FastAPI + SQLite + SQLAlchemy，跑通 Note CRUD | 半天 |
| 2 | 搭前端骨架：Vite + React + TS + TailwindCSS + Router，跑通页面跳转 | 半天 |
| 3 | 笔记编辑核心：标题 + Tiptap 富文本 + Zustand store + 保存草稿 | 1 天 |
| 4 | 图片管理：上传、排序、删除、设封面（前后端联调） | 1 天 |
| 5 | 文生图：后端对接通义万相 + 前端生图面板 + 插入笔记 | 1 天 |
| 6 | 草稿箱：列表页 + 加载草稿 | 半天 |
| 7 | 联调 & 修 bug & 美化 UI | 1 天 |
