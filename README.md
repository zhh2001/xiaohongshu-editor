# Xiaohongshu Editor

> 小红书面试：现场 30 分钟 Vibe Coding 一个网页版笔记编辑器，要求支持文生图。

## 快速启动

```bash
# 1. 后端
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # 填入火山引擎 API Key（不填走 mock）
uvicorn main:app --reload --port 8000

# 2. 前端（新终端）
cd frontend
npm install
npm run dev                   # → http://localhost:5173
```

## 目录结构

```txt
├── DESIGN.md          # 设计方案
├── AGENTS.md          # 开发纪律
├── frontend/          # Vite + React + TS + TailwindCSS
│   └── PLAN.md        # 前端任务清单
└── backend/           # Python + FastAPI + SQLite
    └── PLAN.md        # 后端任务清单
```

## 功能

- 标题 + 富文本正文（Tiptap 编辑器）
- 图片上传、拖拽排序、删除、设封面
- AI 文生图（火山引擎 / Mock）
- 草稿箱（手动保存 + 列表加载）

## 技术栈

| 前端 | 后端 |
| ---- | ---- |
| Vite + React 18 | Python 3.11 + FastAPI |
| TypeScript (strict) | SQLAlchemy 2.0 async |
| TailwindCSS v4 | SQLite |
| Tiptap + Zustand | Pydantic + httpx |
