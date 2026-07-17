# AGENTS.md — 开发纪律（MVP 版）

## 0. MVP 铁律（最高优先级）

1. **边界模糊时，立刻停下来问。** 不确定 API 返回格式？不确定某个交互怎么做？不确定要不要做某个功能？停下来，描述当前已知信息和不确定的点，让做决策的人回答。不要猜。不要假设。
2. **禁止提交任何代码到 Git。** 即 `git commit` 是禁用的。代码只存在于工作区，等方案确认后再决定如何管理。
3. **先跑通再优化。** 先让东西 work，再谈代码质量。MVP 的目标是验证想法，不是建大教堂。
4. **只做 DESIGN.md 里写了的功能。** 不要"顺便做"任何没在设计文档里的东西。如果你觉得某个东西应该做，提出来讨论，不要自己加。
5. **能删就删。** 每写一个文件/函数/组件之前问自己：没有它功能能跑通吗？能跑通就不写。

---

## 1. 环境与工具

### 1.1 技术栈速览

| 层 | 技术 |
| ---- | ---- |
| 前端 | Vite + React 18 + TypeScript + TailwindCSS |
| 后端 | Python 3.11 + FastAPI + SQLAlchemy 2.0 + SQLite |
| 包管理(前端) | pnpm（优先）或 npm |
| 包管理(后端) | pip + venv（MVP 不引入 poetry，减少概念） |

### 1.2 开发启动命令

```bash
# 后端（端口 8000）
cd backend
source venv/bin/activate
uvicorn main:app --reload --port 8000

# 前端（端口 5173，新终端窗口）
cd frontend
pnpm dev
```

### 1.3 准备提交时的检查清单

- [ ] 前后端能联调跑通
- [ ] 没有 `console.log` / `print` 调试残留
- [ ] 没有硬编码的路径/URL（用 `.env` 或常量）
- [ ] `.env` 没被不小心提交（虽然在 MVP 期间不提交代码，但养成习惯）
- [ ] 功能在浏览器里手动走过一遍，没有肉眼可见的 bug

---

## 2. 代码风格

### 2.1 命名规范

| 对象 | 规范 | 示例 |
| ---- | ---- | ---- |
| Python 文件 | snake_case | `note_service.py` |
| Python 类 | PascalCase | `NoteService` |
| Python 函数/变量 | snake_case | `get_note_by_id()` |
| TypeScript 文件 | kebab-case | `use-editor-store.ts` |
| React 组件 | PascalCase | `ImageGrid.tsx` |
| TS Hook | `use` + PascalCase | `useEditorStore` |
| TS 函数/变量 | camelCase | `uploadImage` |
| API 路由 | kebab-case 或 资源复数 | `/api/notes/{id}` |
| 数据库表 | snake_case 复数 | `notes`, `images` |
| 数据库列 | snake_case | `cover_image_id` |

### 2.2 Python 后端规范

```python
# ✅ 好：类型注解 + Pydantic 模型
from pydantic import BaseModel

class NoteCreate(BaseModel):
    title: str = ""

class NoteResponse(BaseModel):
    id: str
    title: str
    content: str | None
    created_at: datetime

@router.post("/api/notes", response_model=NoteResponse)
async def create_note(body: NoteCreate) -> NoteResponse:
    ...

# ❌ 坏：没有类型注解
@router.post("/api/notes")
async def create_note(body):     # 不知道 body 长什么样
    ...
```

- 所有 API 函数必须有类型注解（参数和返回值）
- 所有请求/响应必须定义 Pydantic model
- 不要用 `print` 调试（用 `logging` 或 `logger`）
- 不要用裸 `except:`（至少 `except Exception as e:` 并记录日志）
- 函数不超过 40 行

### 2.3 前端 TypeScript 规范

```typescript
// ✅ 好
interface EditorState {
  noteId: string | null;
  title: string;
  content: JSONContent | null;
  images: ImageItem[];
}

// ❌ 坏
const state: any = { ... };
const data = response as NoteData;
```

- 禁止 `any`
- 禁止 `as` 类型断言（除非你 100% 确定）
- 禁止 `@ts-ignore`
- Props 类型必须显式定义

### 2.4 前端组件规范

```tsx
// ✅ 好：Props 在组件文件内定义
interface ImageCardProps {
  image: ImageItem;
  isCover: boolean;
  onDelete: (id: string) => void;
  onSetCover: (id: string) => void;
}

export function ImageCard({ image, isCover, onDelete, onSetCover }: ImageCardProps) {
  // ...
}
```

- 组件文件名 = 组件名（PascalCase）
- 每个组件一个文件
- 不用 `export default`（全部具名导出）
- Zustand store 只存编辑器全局状态，局部 UI 状态用 `useState`

---

## 3. 前后端协作约定

### 3.1 请求/响应格式

```json
// 成功响应
{
  "data": { ... }
}

// 错误响应
{
  "error": {
    "code": "ERROR_CODE",
    "message": "人类可读的错误描述"
  }
}
```

### 3.2 错误码约定

| code | 含义 |
| ---- | ---- |
| `NOTE_NOT_FOUND` | 笔记 ID 不存在 |
| `IMAGE_NOT_FOUND` | 图片 ID 不存在 |
| `IMAGE_COUNT_EXCEEDED` | 图片数量超过上限（18 张） |
| `FILE_TYPE_NOT_ALLOWED` | 上传的文件类型不允许 |
| `FILE_TOO_LARGE` | 上传的文件超过大小限制 |
| `AI_GENERATION_FAILED` | 文生图调用失败 |
| `AI_GENERATION_TIMEOUT` | 文生图超时 |
| `VALIDATION_ERROR` | 请求参数校验失败 |

### 3.3 前端 API 调用封装

所有 API 调用通过 `api/client.ts` 中的统一函数发请求，不要在各组件里裸调 `fetch`：

```typescript
// api/client.ts
const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export async function apiGet<T>(path: string): Promise<T> { ... }
export async function apiPost<T>(path: string, body: unknown): Promise<T> { ... }
export async function apiPut<T>(path: string, body: unknown): Promise<T> { ... }
export async function apiDelete(path: string): Promise<void> { ... }
export async function apiUpload<T>(path: string, formData: FormData): Promise<T> { ... }
```

---

## 4. Git 纪律

- **禁止 `git commit`**。代码在工作区修改即可。
- `git add` 也只能在需要 `git diff` 查看变更时使用。
- 如果需要保存阶段性成果，用 `git stash` 或复制目录做备份。
- 分支随意创建（`git checkout -b feat/xxx`），但不要 push 和 commit。

---

## 5. 文件组织纪律

### 5.1 什么放哪里

```txt
frontend/src/
├── pages/        → 页面级组件（对应路由）
├── components/   → 可复用的 UI 组件
├── stores/       → Zustand 全局状态
├── api/          → API 调用封装
├── types/        → 共享 TypeScript 类型
└── lib/          → 纯工具函数、常量

backend/
├── routers/      → FastAPI APIRouter（路由层，不写业务逻辑）
├── services/     → 业务逻辑（被 router 调用）
├── models.py     → SQLAlchemy ORM 模型
├── schemas.py    → Pydantic 请求/响应模型
├── database.py   → 数据库连接配置
└── main.py       → FastAPI app 入口
```

### 5.2 依赖方向

```txt
routers → services → models / database
          services → schemas (入参校验/出参格式化)

前端:
pages → components → stores → api
```

不允许反向依赖（如 services import router）。

---

## 6. 测试纪律

MVP 阶段 **不做强制单元测试**。但要保证：

- 每写完一个后端 API 端点，用 FastAPI 自带的 Swagger 页面（`http://localhost:8000/docs`）手动测试一下
- 每写完一个前端功能，在浏览器里手动操作一遍
- 如果发现 bug，先修 bug 再继续写新功能

等 MVP 跑通后再补测试。

---

## 7. 安全纪律（MVP 适度执行）

- **文件上传**：校验文件类型（白名单 jpg/png/webp）和大小（< 20MB），前端和后端都要做
- **XSS**：Tiptap 输出的 HTML 用 DOMPurify 清洗后再渲染
- **API Key**：通义万相的 API Key 放 `.env`，前端不能获取到
- **SQL 注入**：用 SQLAlchemy ORM 而不是拼接 SQL 字符串
- **CORS**：后端只允许前端 dev server origin（`http://localhost:5173`）

---

## 8. 遇到问题时的决策流程

1. **方案里写了的** → 照着方案做
2. **方案里没写但能合理推断的** → 按最简单的做法做，然后在代码里加注释标记 `// NOTE: ...`
3. **方案里没写且有多种可能性的** → ⚠️ **停下来，描述问题和备选方案，问清楚再动手**
4. **方案和实际情况冲突的** → ⚠️ **停下来，描述冲突，问清楚再动手**

---

## 9. 日常开发流程

```txt
1. 确认今天要做的功能（对应 DESIGN.md 实施步骤里的哪一步）
2. 如果是后端：写 router + service + 可能加 model/schema → Swagger 手动测
3. 如果是前端：写 page/component + store + api 调用 → 浏览器手动测
4. 前后端都写完了 → 联调跑通
5. 继续下一步
```
