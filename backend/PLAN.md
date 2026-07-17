# 后端开发计划 — 小红书笔记编辑器 MVP

> **给新 Agent 的速览**：一个 Python FastAPI + SQLite 的后端，提供笔记 CRUD、图片上传、文生图接口。下方是逐步任务清单。已完成的打 `[x]`，当前在做的标 `▶`，遇到阻塞标 `BLOCKED`。读完本文即可开始写代码，无需翻阅 DESIGN.md。

---

## 0. 快速启动

```bash
cd backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env              # 编辑填入通义万相 API Key
uvicorn main:app --reload --port 8000
```

API 文档自动生成：启动后访问 <http://localhost:8000/docs>（Swagger UI）

---

## 1. 项目初始化 `[x]`

- [x] 创建目录结构（见下方）
- [x] 写 `requirements.txt`
- [x] 写 `.env.example`
- [x] 写 `.gitignore`（至少忽略 `venv/`, `__pycache__/`, `.env`, `*.db`, `uploads/`）
- [x] venv 创建 + 依赖安装
- [x] 创建空 `uploads/` 目录 + 放一个 `.gitkeep`
- [x] 验证：`uvicorn main:app --reload` 能启动，访问 `/docs` 能看到 Swagger

### 目录结构

```txt
backend/
├── requirements.txt
├── .env.example
├── .gitignore
├── main.py                  ← FastAPI 应用入口 + CORS + StaticFiles
├── database.py              ← SQLAlchemy engine + session 工厂
├── models.py                ← ORM 模型（Note, Image）
├── schemas.py               ← Pydantic 请求/响应模型
├── routers/
│   ├── __init__.py
│   ├── notes.py             ← /api/notes/*
│   ├── images.py            ← /api/notes/{id}/images/*
│   └── ai.py                ← /api/ai/generate
├── services/
│   ├── __init__.py
│   ├── note_service.py
│   ├── image_service.py
│   └── ai_service.py
└── uploads/                 ← 图片存储（gitignore）
    └── .gitkeep
```

---

## 2. 依赖 & 配置 `[x]`

> **依赖**：步骤 1

### 2.1 `requirements.txt` `[x]`

```txt
fastapi==0.115.*
uvicorn[standard]==0.32.*
sqlalchemy[asyncio]==2.0.*
aiosqlite==0.20.*
pydantic==2.*
python-dotenv==1.*
python-multipart==0.0.*
httpx==0.28.*
```

> 版本号写 `*` 表示取该大版本最新。如果装不上就去掉版本约束。

### 2.2 `.env.example` `[x]`

```bash
DATABASE_URL=sqlite+aiosqlite:///./data.db
AI_API_KEY=your_dashscope_api_key_here
AI_API_ENDPOINT=https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis
UPLOAD_DIR=./uploads
MAX_FILE_SIZE_MB=20
CORS_ORIGINS=http://localhost:5173
```

---

## 3. 基础设施层 `[x]`

> **依赖**：步骤 2

### 3.1 `main.py` `[x]`

```python
# 要做的事：
- from dotenv import load_dotenv; load_dotenv()  ← 放最前面
- 创建 FastAPI app (title="小红书笔记编辑器 API")
- 配置 CORS middleware（allow_origins 读自环境变量，逗号分隔）
- 挂载 StaticFiles: app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")
- 注册 routers: notes, images, ai
- 在 startup 事件里调 database.init_db() 建表
```

### 3.2 `database.py` `[x]`

```python
# 要做的事：
- 创建 async SQLAlchemy engine（用 aiosqlite 驱动）
- 创建 async session factory (async_sessionmaker)
- 提供 async get_db() 依赖注入函数（yield session）
- 提供 init_db() 函数：用 Base.metadata.create_all 建表
```

> **为什么用 async**：FastAPI 原生支持 async，SQLAlchemy 2.0 async 已稳定。用 async 可以避免阻塞事件循环，尤其是文生图需要调外部 HTTP。

### 3.3 `models.py` `[x]`

```python
from sqlalchemy import Column, String, Integer, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import DeclarativeBase, relationship
import uuid, datetime

class Base(DeclarativeBase):
    pass

class Note(Base):
    __tablename__ = "notes"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    title = Column(String, default="")
    content = Column(Text, nullable=True)   # Tiptap JSON 字符串
    cover_image_id = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    images = relationship("Image", back_populates="note", cascade="all, delete-orphan",
                          order_by="Image.sort_order")

class Image(Base):
    __tablename__ = "images"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    note_id = Column(String, ForeignKey("notes.id", ondelete="CASCADE"), nullable=False)
    filename = Column(String, nullable=False)       # 服务器上的 UUID 文件名
    original_name = Column(String, nullable=False)  # 用户上传时的原始文件名
    sort_order = Column(Integer, default=0)
    is_ai_generated = Column(Boolean, default=False)
    ai_prompt = Column(String, nullable=True)
    width = Column(Integer, nullable=True)
    height = Column(Integer, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    note = relationship("Note", back_populates="images")
```

> `cover_image_id` 存在 Note 上而不是 Image 上。一个笔记只有一张封面。它的值是某个 Image 的 id。删除图片时如果它是封面，需要同时把 Note 的 cover_image_id 置空（在 service 层处理）。

### 3.4 `schemas.py` `[x]`

```python
from pydantic import BaseModel, Field
from datetime import datetime

# ---- 笔记 ----
class NoteCreate(BaseModel):
    title: str = ""

class NoteUpdate(BaseModel):
    title: str | None = None
    content: str | None = None
    cover_image_id: str | None = None

class NoteListItem(BaseModel):
    id: str
    title: str
    updated_at: datetime
    cover_image_url: str | None = None  # 前端用这个 URL 显示缩略图

class NoteDetail(BaseModel):
    id: str
    title: str
    content: str | None
    cover_image_id: str | None
    created_at: datetime
    updated_at: datetime

# ---- 图片 ----
class ImageResponse(BaseModel):
    id: str
    note_id: str
    filename: str
    original_name: str
    sort_order: int
    is_ai_generated: bool
    ai_prompt: str | None
    width: int | None
    height: int | None
    created_at: datetime

class ReorderRequest(BaseModel):
    image_ids: list[str]

# ---- AI 生图 ----
class GenerateImageRequest(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=500)
    aspect_ratio: str = "3:4"   # 1:1 / 3:4 / 4:3 / 9:16
    count: int = Field(default=2, ge=1, le=4)

class GeneratedImageItem(BaseModel):
    url: str
    width: int
    height: int

class GenerateImageResponse(BaseModel):
    images: list[GeneratedImageItem]

# ---- 通用 ----
class NoteDetailResponse(BaseModel):
    note: NoteDetail
    images: list[ImageResponse]

class DataResponse(BaseModel):
    data: NoteDetailResponse | NoteListItem | list[NoteListItem] | ImageResponse | GenerateImageResponse | None
```

> Pydantic 模型全部定义在 schemas.py，router 和 service 引用。不直接在 router 里内联定义类型。

---

## 4. 笔记 CRUD `[x]`

> **依赖**：步骤 3

### 4.1 `routers/notes.py` `[x]`

端点：

- `POST /api/notes` — 创建笔记
  - 入参：`NoteCreate`（可选，默认 title=""）
  - 逻辑：生成 UUID → 插入 notes 表 → 返回 NoteDetail
  - 响应：`{"data": {...}}`

- `GET /api/notes` — 笔记列表
  - 按 updated_at 降序
  - 返回 `NoteListItem[]`（含 coverImageUrl 拼接逻辑）
  - 响应：`{"data": [...]}`

- `GET /api/notes/{note_id}` — 笔记详情
  - 查 Note + 关联 Images
  - 返回 `{"note": NoteDetail, "images": ImageResponse[]}`
  - 404 如果不存在

- `PUT /api/notes/{note_id}` — 更新笔记
  - 入参：`NoteUpdate`
  - 只更新传入的字段（非 None 的字段）
  - 更新 updated_at
  - 返回更新后的 NoteDetail
  - 404 如果不存在

- `DELETE /api/notes/{note_id}` — 删除笔记
  - 级联删除所有关联图片（物理文件 + 数据库记录）
  - 204 无响应体
  - 404 如果不存在

### 4.2 `services/note_service.py` `[x]`

```python
# 函数签名：

async def create_note(db: AsyncSession) -> Note
async def list_notes(db: AsyncSession) -> list[dict]  # 返回字典列表（方便拼接 coverImageUrl）
async def get_note(db: AsyncSession, note_id: str) -> Note | None
async def update_note(db: AsyncSession, note_id: str, data: NoteUpdate) -> Note | None
async def delete_note(db: AsyncSession, note_id: str) -> bool  # 返回 True/False
```

实现要点：

- `create_note`：`note = Note()` → `db.add(note)` → `await db.commit()` → `await db.refresh(note)` → return
- `list_notes`：select 所有 notes，按 updated_at desc；每条拼接 cover_image_url；如果 note.cover_image_id 存在，从 images 表查对应 filename，拼 `/uploads/{filename}`；如果没有封面返回 None
- `get_note`：`select(Note).where(Note.id == note_id)`，`.options(selectinload(Note.images))`
- `update_note`：先查，只 set 非 None 字段，commit，refresh
- `delete_note`：先查，如果存在则遍历 images 删除物理文件，然后 `db.delete(note)`

---

## 5. 图片管理 `[x]`

> **依赖**：步骤 4

### 5.1 `routers/images.py` `[x]`

端点：

- `POST /api/notes/{note_id}/images` — 上传图片
  - 入参：`file: UploadFile`（multipart/form-data）
  - 校验：文件类型（jpg/png/webp）、大小（< MAX_FILE_SIZE_MB）
  - 生成 UUID 文件名（保留原始扩展名）
  - 写入 `uploads/{uuid}.{ext}`
  - 插入 images 表（sort_order = 当前该笔记最大 sort_order + 1）
  - 返回 `ImageResponse`
  - 如果图片数量已达 MAX_IMAGES(18)，返回 400

- `DELETE /api/notes/{note_id}/images/{image_id}` — 删除图片
  - 如果该图片是封面图，同时把 Note.cover_image_id 置空
  - 删除物理文件
  - 删除数据库记录
  - 204 no content

- `PUT /api/notes/{note_id}/images/reorder` — 重新排序
  - 入参：`ReorderRequest`（image_ids 数组）
  - 校验：image_ids 的数量和内容与数据库中该笔记的图片集合一致
  - 按数组顺序设置每张图的 sort_order（0, 1, 2, ...）
  - 200，返回空 data

### 5.2 `services/image_service.py` `[x]`

```python
async def save_uploaded_image(
    db: AsyncSession,
    note_id: str,
    file: UploadFile
) -> Image: ...

async def delete_image(
    db: AsyncSession,
    note_id: str,
    image_id: str
) -> bool: ...

async def reorder_images(
    db: AsyncSession,
    note_id: str,
    image_ids: list[str]
) -> bool: ...

async def get_image_count(db: AsyncSession, note_id: str) -> int: ...
```

实现细节：

- `save_uploaded_image`：用 `uuid.uuid4().hex` 生成文件名，`Path(file.filename).suffix` 拿扩展名。用 `aiofiles` 或者 `shutil.copyfileobj` 写入（`UploadFile` 自带异步方法）。获取图片尺寸可以用 `PIL.Image`（需要额外装 Pillow），或者 MVP 阶段先不记录宽高（设为 None）。
- `delete_image`：先查 image，用 `Path(UPLOAD_DIR, image.filename).unlink(missing_ok=True)` 删除文件。然后如果 `note.cover_image_id == image_id`，设 `note.cover_image_id = None`。最后删除 image 记录。
- `reorder_images`：先查该笔记所有图片，校验传入的 image_ids 集合一致。然后逐个更新 sort_order。

---

## 6. AI 文生图 `[x]`

> **依赖**：步骤 3

### 6.1 `routers/ai.py` `[x]`

- `POST /api/ai/generate` — 发起文生图
  - 入参：`GenerateImageRequest`
  - 调 `ai_service.generate_images()`
  - 成功返回 `GenerateImageResponse`
  - 失败返回 `AI_GENERATION_FAILED` 或 `AI_GENERATION_TIMEOUT`
  - 超时时间：30 秒

### 6.2 `services/ai_service.py` `[x]`

```python
async def generate_images(
    prompt: str,
    aspect_ratio: str = "3:4",
    count: int = 4
) -> list[dict]:  # [{"url": "...", "width": 1080, "height": 1440}, ...]
```

实现逻辑：

1. 读环境变量 `AI_API_KEY`, `AI_API_ENDPOINT`
2. 构造请求体（通义万相格式，需查阅官方文档确认字段）：

```python
# 通义万相 text2image API 大致格式（需要对着官方文档最终确认）：
body = {
    "model": "wanx-v1",
    "input": {
        "prompt": prompt,
    },
    "parameters": {
        "n": count,
        "size": aspect_ratio_to_size(aspect_ratio),  # "3:4" → "768*1024"
    }
}
```

1. 用 `httpx.AsyncClient` 发 POST，headers 带 `Authorization: Bearer {API_KEY}`
2. 等待响应，解析 `output.results[].url`
3. 返回 `[{url, width, height}]` 列表

> **⚠️ 阻塞点**：通义万相 API 的具体请求/响应格式需要对着官方文档确认。如果当前没有 API Key 或不通，先用 mock 数据让前端能调通 UI 流程：

```python
# Mock 模式（AI_API_KEY 为空时启用）
MOCK_IMAGES = [
    {"url": "https://picsum.photos/768/1024", "width": 768, "height": 1024},
    {"url": "https://picsum.photos/769/1024", "width": 768, "height": 1024},
]
# 模拟 3 秒延迟后返回
await asyncio.sleep(3)
return MOCK_IMAGES[:count]
```

> **后续补充**：加一个 `/api/notes/{id}/images/from-url` 端点，让前端能把 AI 生成的 URL 图片保存为笔记图片（后端下载到本地）。MVP 阶段可暂时让前端 fetch 图片转 blob 再调 upload 接口。

---

## 7. 错误处理 & 日志 `[ ]`

> **依赖**：步骤 3（与其他步骤并行）

- [ ] 在 `main.py` 加全局 exception handler：
  - `HTTPException` → 统一格式 `{"error": {"code": "...", "message": "..."}}`
  - 未捕获异常 → 500 + logging
- [ ] 在 `main.py` 配置 logging：

  ```python
  import logging
  logging.basicConfig(level=logging.INFO)
  logger = logging.getLogger(__name__)
  ```

- [ ] 关键操作加日志：笔记创建/删除、图片上传/删除、AI 调用成功/失败

---

## 8. 收尾 & 验证 `[ ]`

- [ ] 完整 API 走测：
  1. POST `/api/notes` → 拿到 id
  2. PUT `/api/notes/{id}` 更新标题和正文
  3. POST `/api/notes/{id}/images` 上传图片 → 拿到 image id
  4. PUT `/api/notes/{id}/images/reorder`
  5. DELETE `/api/notes/{id}/images/{imageId}`
  6. POST `/api/ai/generate`（或 mock）
  7. GET `/api/notes` 列表
  8. DELETE `/api/notes/{id}`
- [ ] 验证 CORS：前端 dev server 能正常调后端 API
- [ ] 验证文件清理：删除笔记后 `uploads/` 目录下对应文件被清理
- [ ] 验证 Swagger 文档：所有端点都有正确的请求/响应 schema

---

## A. 附录：关键决策记录

| # | 决策 | 理由 | 日期 |
| - | ---- | ---- | ---- |
| 1 | SQLite 而非 PostgreSQL | MVP 零配置，单机不并发 | 2026-07-17 |
| 2 | Async SQLAlchemy + aiosqlite | FastAPI 原生 async，文生图调外部 HTTP 不应阻塞 | 2026-07-17 |
| 3 | 图片存本地文件系统，FastAPI StaticFiles 直接 serve | 零配置，MVP 不需要 OSS | 2026-07-17 |
| 4 | 文生图同步调用，30s 超时 | MVP 不做异步任务队列，减少复杂度 | 2026-07-17 |
| 5 | AI Provider 改用火山引擎（即梦文生图 3.1） | 用户提供火山引擎 API Key，通义万相废弃 | 2026-07-17 |
| 6 | AI 不可用时用 mock 数据 | 保证前端 UI 能先行开发 | 2026-07-17 |
| 7 | 禁用 git commit | 用户明确要求 | 2026-07-17 |
| 8 | 火山引擎需 SigV4 签名鉴权 | 需 Access Key + Secret Key 双凭证 | 2026-07-17 |

---

## B. 附录：API 端点总览

| 方法 | 路径 | 请求体 | 响应 `data` | 错误码 |
| ---- | ---- | ------ | ----------- | ------ |
| POST | `/api/notes` | `{}` | `NoteDetail` | — |
| GET | `/api/notes` | — | `NoteListItem[]` | — |
| GET | `/api/notes/{id}` | — | `{note, images}` | `NOTE_NOT_FOUND` |
| PUT | `/api/notes/{id}` | `{title?, content?, coverImageId?}` | `NoteDetail` | `NOTE_NOT_FOUND` |
| DELETE | `/api/notes/{id}` | — | `null` | `NOTE_NOT_FOUND` |
| POST | `/api/notes/{id}/images` | FormData(`file`) | `ImageResponse` | `NOTE_NOT_FOUND`, `FILE_TYPE_NOT_ALLOWED`, `FILE_TOO_LARGE`, `IMAGE_COUNT_EXCEEDED` |
| DELETE | `/api/notes/{id}/images/{iid}` | — | `null` | `NOTE_NOT_FOUND`, `IMAGE_NOT_FOUND` |
| PUT | `/api/notes/{id}/images/reorder` | `{imageIds:[]}` | `null` | `NOTE_NOT_FOUND`, `VALIDATION_ERROR` |
| POST | `/api/ai/generate` | `{prompt, aspectRatio, count}` | `{images:[{url,w,h}]}` | `AI_GENERATION_FAILED`, `AI_GENERATION_TIMEOUT` |
