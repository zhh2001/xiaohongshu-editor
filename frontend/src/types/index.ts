// ---- 笔记 ----
export interface Note {
  id: string
  title: string
  content: string | null // Tiptap JSON 字符串
  coverImageId: string | null
  createdAt: string
  updatedAt: string
}

export interface NoteListItem {
  id: string
  title: string
  updatedAt: string
  coverImageUrl: string | null
}

export interface NoteDetail {
  note: Note
  images: ImageItem[]
}

// ---- 图片 ----
export interface ImageItem {
  id: string
  noteId: string
  filename: string
  originalName: string
  sortOrder: number
  isAiGenerated: boolean
  aiPrompt: string | null
  width: number | null
  height: number | null
  createdAt: string
}

export interface ReorderRequest {
  imageIds: string[]
}

// ---- AI 生图 ----
export interface GenerateImageRequest {
  prompt: string
  aspectRatio: string
  count: number
}

export interface GeneratedImageItem {
  url: string
  width: number
  height: number
}

export interface GenerateImageResponse {
  images: GeneratedImageItem[]
}

// ---- API 包装 ----
export interface ApiResponse<T> {
  data: T
}

export interface ApiError {
  error: {
    code: string
    message: string
  }
}

// ---- 其他 ----
export type AspectRatio = '1:1' | '3:4' | '4:3' | '9:16'
