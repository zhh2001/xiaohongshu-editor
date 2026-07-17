# 前端开发计划 — 小红书笔记编辑器 MVP

> **给新 Agent 的速览**：一个 Vite + React + TS 的小红书笔记编辑器。下方是逐步任务清单。已完成的打 `[x]`，当前在做的标 `>`，遇到阻塞标 `BLOCKED`。读完本文即可开始写代码，无需翻阅 DESIGN.md。

---

## 0. 快速启动

```bash
cd frontend
pnpm install
pnpm dev          # → http://localhost:5173
```

环境变量（`frontend/.env`）：

```txt
VITE_API_BASE_URL=http://localhost:8000
```

依赖后端先跑起来（`cd ../backend && uvicorn main:app --reload --port 8000`）。

---

## 1. 项目初始化 `[x]`

- [x] `npm create vite frontend --template react-ts`（npm 替代 pnpm，pnpm 未安装）
- [x] 安装依赖（TailwindCSS v4 用 `@tailwindcss/vite`，无需 postcss/autoprefixer；舍去 `@tiptap/extension-image`，正文图片分离）
- [x] 配置 TailwindCSS（v4 CSS-first 配置，无需 `tailwind.config.js`）
- [x] 配置 `tsconfig.json` 路径别名 `@/` → `src/`
- [x] 配置 `vite.config.ts` 的路径别名和 proxy
- [x] 清掉 Vite 模板自带的无用文件（App.css、assets/）
- [x] 创建基础目录结构（pages/, components/, stores/, api/, types/, lib/）
- [x] 写 `src/types/index.ts`（共享类型）
- [x] 写 `src/api/client.ts`（统一 fetch 封装）
- [x] 写 `src/lib/constants.ts`（常量）
- [x] 验证：`npx vite build` 构建成功

### 目录结构

```txt
frontend/src/
├── main.tsx
├── App.tsx                      ← 路由在这里
├── index.css                    ← Tailwind 指令
├── pages/
│   ├── EditorPage.tsx           ← 核心页面
│   └── DraftListPage.tsx        ← 草稿箱
├── components/
│   ├── TitleInput.tsx
│   ├── RichTextEditor.tsx
│   ├── ImageGrid.tsx
│   ├── ImageCard.tsx
│   ├── AIImagePanel.tsx
│   └── AIImageResultCard.tsx
├── stores/
│   └── useEditorStore.ts
├── api/
│   └── client.ts
├── types/
│   └── index.ts
└── lib/
    └── constants.ts
```

---

## 2. 类型定义 & API 封装 & 常量 `[x]`

> **依赖**：步骤 1 完成

### 2.1 `src/types/index.ts` `[x]`

```typescript
// 需要定义的类型：
- Note（id, title, content, coverImageId, createdAt, updatedAt）
- ImageItem（id, noteId, filename, originalName, sortOrder, isAiGenerated, aiPrompt, width, height）
- NoteListItem（id, title, updatedAt, coverImageUrl?）
- GenerateImageRequest（prompt, aspectRatio, count）
- GenerateImageResponse（images: Array<{url, width, height}>）
- ReorderRequest（imageIds: string[]）
- ApiResponse<T>（data: T）
- ApiError（error: {code, message}）
- AspectRatio 类型（'1:1' | '3:4' | '4:3' | '9:16'）
```

### 2.2 `src/api/client.ts` `[x]`

```typescript
// 导出的函数（全部用 async/await + 泛型）：

apiGet<T>(path: string): Promise<T>
apiPost<T>(path: string, body?: unknown): Promise<T>
apiPut<T>(path: string, body: unknown): Promise<T>
apiDelete(path: string): Promise<void>
apiUpload<T>(path: string, formData: FormData): Promise<T>

// 内部逻辑：
// - BASE_URL 从 import.meta.env.VITE_API_BASE_URL 读取
// - 自动解析 res.json()
// - 非 2xx 状态码抛出 Error（附带服务端 error.code 和 message）
// - apiUpload 用 FormData，不设 Content-Type header（让浏览器自动带 boundary）
```

### 2.3 `src/lib/constants.ts` `[x]`

```typescript
export const MAX_IMAGES = 18;
export const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const ASPECT_RATIOS = [
  { value: '3:4' as const, label: '3:4（小红书推荐）' },
  { value: '1:1' as const, label: '1:1' },
  { value: '4:3' as const, label: '4:3' },
  { value: '9:16' as const, label: '9:16' },
];
export const GENERATE_COUNT_OPTIONS = [1, 2, 4];
export const DEFAULT_GENERATE_COUNT = 2;
```

---

## 3. 路由 & App 骨架 `[x]`

> **依赖**：步骤 2

- [x] `App.tsx`：BrowserRouter + Routes（3 条路由已配置）
- [ ] `EditorPage.tsx` 骨架：从 URL 拿 note id，调 store 初始化（占位页面已创建，store 集成待步骤 4）
- [x] `DraftListPage.tsx` 骨架：占位页面 + 返回链接

---

## 4. Zustand Store `[x]`

> **依赖**：步骤 2

- [ ] 写 `src/stores/useEditorStore.ts`

```typescript
interface EditorState {
  // 数据
  noteId: string | null;
  title: string;
  content: JSONContent | null;   // Tiptap JSON
  images: ImageItem[];
  coverImageId: string | null;
  isDirty: boolean;              // 是否有未保存的修改

  // AI 生图
  aiPrompt: string;
  aiAspectRatio: '1:1' | '3:4' | '4:3' | '9:16';
  aiCount: number;
  aiGenerating: boolean;         // 是否正在生成
  aiResults: Array<{url: string; width: number; height: number}>;

  // Actions
  setNoteId(id: string): void;
  setTitle(title: string): void;
  setContent(content: JSONContent): void;
  addImage(image: ImageItem): void;
  removeImage(imageId: string): void;
  reorderImages(imageIds: string[]): void;
  setCoverImage(imageId: string): void;
  loadNote(note: Note, images: ImageItem[]): void;
  reset(): void;

  // AI actions
  setAiPrompt(prompt: string): void;
  setAiAspectRatio(ratio): void;
  setAiCount(count: number): void;
  setAiGenerating(v: boolean): void;
  setAiResults(results): void;
  clearAiResults(): void;
}
```

关键实现细节：

- `addImage` 时自动设置 `sortOrder`
- `reorderImages` 根据传入的 imageIds 数组顺序重新分配 sortOrder
- `setCoverImage` 更新 `coverImageId`
- `loadNote` 从服务端获取数据后批量填充
- `reset` 清空所有状态（用于从编辑器返回后重新进入）

---

## 5. 编辑器核心组件 `[x]`

> **依赖**：步骤 3、4

### 5.1 `TitleInput.tsx` `[x]`

- 一个大的 textarea 或 input（无边框样式、大字号）
- placeholder: "请输入笔记标题..."
- onChange → `useEditorStore().setTitle()`
- value 从 store 读取

### 5.2 `RichTextEditor.tsx` `[x]`

- 基于 Tiptap，扩展列表：
  - `StarterKit`（含 Bold, Italic, Strike, Code, Paragraph, Heading, List 等）
  - `Placeholder`（placeholder: "开始写你的笔记内容..."）
- 工具栏：Bold / Italic / 无序列表 / Emoji（可暂不做）
- 内容变更时 onUpdate → `useEditorStore().setContent(editor.getJSON())`
- 加载已有内容时：`editor.commands.setContent(content)`
- 编辑器高度撑满可用空间，最小 300px

> **注意**：Tiptap 的 content 类型是 `JSONContent`，需要从 `@tiptap/core` 导入类型。如果类型不好处理，先用 `Record<string, unknown>` 顶替，功能跑通后再收紧。

---

## 6. 图片管理组件 `[x]`

> ⚠️ 拖拽排序暂未实现（@dnd-kit 集成放到联调阶段）；图片压缩暂跳过（browser-image-compression 已安装，后续启用）。
>
> **依赖**：步骤 4、5

### 6.1 `ImageCard.tsx` `[x]`

- Props：`image: ImageItem`, `isCover: boolean`, `onDelete`, `onSetCover`
- 显示图片缩略图（后端返回的 URL：`http://localhost:8000/uploads/{filename}`）
- 如果是封面，左上角显示"封面"标签
- 悬停时显示操作按钮：删除（×）、设为封面
- AI 生成的图片显示小标记（如右下角 🤖 icon）

### 6.2 `ImageGrid.tsx` `[x]`

- 展示图片列表（从 store 读取 images，按 sortOrder 排序）
- 使用 `@dnd-kit/core` + `@dnd-kit/sortable` 实现拖拽排序
- 拖拽结束后调 `store.reorderImages()` + API 同步
- 最后一张卡片是"+"上传按钮
- 数量达到 MAX_IMAGES(18) 时隐藏"+"按钮
- "+"按钮点击 → 触发隐藏的 `<input type="file" multiple accept="image/*">`

### 6.3 图片上传逻辑 `[x]`（文件类型/大小校验 + 逐个上传 + 进度提示，压缩暂跳过）

- 文件选择后：
  1. 校验类型和大小（用 constants）
  2. 用 `browser-image-compression` 压缩（maxSizeMB: 2）
  3. 逐个调 `apiUpload('/api/notes/{noteId}/images', formData)`
  4. 每上传成功一个，调 `store.addImage()`
- 上传过程中显示进度（至少"上传中 2/5"这样的文字）
- 上传失败显示 toast（先用 `alert` 或简单的 error state，不引入 toast 库）

---

## 7. AI 文生图面板 `[x]`

> **依赖**：步骤 4、5

### 7.1 `AIImagePanel.tsx` `[x]`

- 输入框：提示词（textarea，带字数统计，最多 500 字）
- 比例选择：按钮组（从 ASPECT_RATIOS 读取）
- 数量选择：按钮组（1/2/4）
- "生成图片"按钮
- 点击生成：
  1. 校验提示词非空
  2. `store.setAiGenerating(true)`
  3. POST `/api/ai/generate` { prompt, aspectRatio, count }
  4. 成功后 `store.setAiResults(response.images)`
  5. 失败显示错误信息
  6. `store.setAiGenerating(false)`
- 生成中显示"Skeleton"占位（灰色方块 + 闪烁动画），按钮禁用
- 显示生成结果：`AIImageResultCard` 组件

### 7.2 `AIImageResultCard.tsx` `[x]`

- Props：`imageUrl`, `width`, `height`, `onInsert`
- 显示生成图片缩略图
- "插入到笔记"按钮
- 插入逻辑：调后端 `POST /api/notes/{id}/images/from-url`（或先由后端下载），然后 `store.addImage()`

> **疑问点**：AI 返回的是临时 URL 还是 base64？需要先验证。如果是临时 URL，后端需要提供 `/api/notes/{id}/images/from-url` 端点让后端下载。如果后端还没做这个端点，暂时用 `apiUpload` 的方式绕过：前端 fetch 图片 → 转 Blob → 调 upload 接口。

---

## 8. EditorPage 组装 `[x]`

> **依赖**：步骤 5、6、7

- [x] 页面布局（自上而下，单栏，居中，最大宽度 800px）
  1. 顶部工具栏（Logo / 草稿箱 / 保存按钮）
  2. 封面图区（显示 `coverImageId` 对应的图片，如无则显示上传提示）
  3. 标题输入（TitleInput）
  4. 正文编辑器（RichTextEditor）
  5. 图片网格（ImageGrid）
  6. AI 生图面板（AIImagePanel，默认折叠状态）

- [x] 进入页面逻辑（新建 POST /api/notes → 编辑 GET /api/notes/{id}，含 loading/error 状态）

- [x] 保存按钮逻辑（SaveButton 组件：PUT /api/notes/{id} + isDirty 状态 + 成功反馈）

- [x] 草稿箱按钮 → navigate('/drafts')

---

## 9. DraftListPage `[x]`

> **依赖**：步骤 3

- [x] GET `/api/notes` 获取列表（含 loading/error 状态）
- [x] 展示卡片网格（每条：封面缩略图 + 标题 + 相对时间）
- [x] 点击卡片 → navigate(`/editor/${id}`)
- [x] 空列表显示"暂无草稿"
- [x] 左上角"返回编辑器"按钮 → navigate('/')

---

## 10. 收尾 & 联调 `[ ]`

- [ ] 前后端联调走通完整流程：新建 → 编辑 → 保存 → 草稿箱加载 → 继续编辑
- [ ] 图片上传走通：上传 → 显示 → 排序 → 删除 → 设封面
- [ ] 文生图走通：输入提示词 → 生成 → 插入笔记图片区
- [ ] 错误处理覆盖：网络断开、后端报错、超时、文件类型/大小不合法
- [ ] 美化：整体视觉对齐小红书风格（白底、圆角、间距、配色参考小红书红 #FF2442）
- [ ] 响应式：MVP 只做桌面端（最小宽度 1024px），不做移动端适配

---

## A. 附录：关键决策记录

| # | 决策 | 理由 | 日期 |
| - | ---- | ---- | ---- |
| 1 | 前端用 Vite 而非 Next.js | MVP 只有 2 个页面，不需要 SSR | 2026-07-17 |
| 2 | 不做移动端预览 | MVP 范围外 | 2026-07-17 |
| 3 | 正文和图片分离（正文不含内嵌图片） | 简化 Tiptap 配置，图片统一在下方管理 | 2026-07-17 |
| 4 | 草稿只做手动保存，不做自动保存 | 减少复杂度，先跑通核心 | 2026-07-17 |
| 5 | 不用 TanStack Query，直接 fetch | MVP 数据量小，不需要缓存层 | 2026-07-17 |
| 6 | 禁用 git commit | 用户明确要求 | 2026-07-17 |
| 7 | 取消 @dnd-kit 拖拽排序 | 用户明确要求取消，图片按上传时间自然排序 | 2026-07-17 |

---

## B. 附录：与后端的接口契约

| 方法 | 路径 | 请求体 | 响应 `data` |
| ---- | ---- | ------ | ----------- |
| POST | `/api/notes` | `{}` 或 `{title: ""}` | `Note` |
| GET | `/api/notes` | — | `NoteListItem[]` |
| GET | `/api/notes/{id}` | — | `{note: Note, images: ImageItem[]}` |
| PUT | `/api/notes/{id}` | `{title, content, coverImageId}` | `Note` |
| DELETE | `/api/notes/{id}` | — | — |
| POST | `/api/notes/{id}/images` | FormData (`file`) | `ImageItem` |
| DELETE | `/api/notes/{id}/images/{imageId}` | — | — |
| PUT | `/api/notes/{id}/images/reorder` | `{imageIds: string[]}` | — |
| POST | `/api/ai/generate` | `{prompt, aspectRatio, count}` | `{images: [{url, width, height}]}` |

> 后端 `/api/notes/{id}` 的响应包含 `images` 数组，这样前端一次请求就能拿到完整笔记数据。

---

## C. 附录：图片 URL 拼接规则

后端图片存储在 `backend/uploads/` 目录，通过 FastAPI StaticFiles 对外暴露。

图片 URL = `{VITE_API_BASE_URL}/uploads/{filename}`

例如：`http://localhost:8000/uploads/a1b2c3d4.png`

前端 `ImageItem.filename` 字段存储的就是文件名（如 `a1b2c3d4.png`），显示时拼接完整 URL。
