import { create } from 'zustand'
import type { ImageItem, Note, AspectRatio, GeneratedImageItem } from '@/types'

// NOTE: Tiptap JSONContent 类型过于复杂，store 中用 unknown 存储，
// RichTextEditor 组件负责序列化/反序列化
type JSONContent = Record<string, unknown>

interface EditorState {
  // 数据
  noteId: string | null
  title: string
  content: JSONContent | null
  images: ImageItem[]
  coverImageId: string | null
  isDirty: boolean

  // AI 生图
  aiPrompt: string
  aiAspectRatio: AspectRatio
  aiCount: number
  aiGenerating: boolean
  aiResults: GeneratedImageItem[]

  // Actions
  setNoteId: (id: string) => void
  setTitle: (title: string) => void
  setContent: (content: JSONContent) => void
  addImage: (image: ImageItem) => void
  removeImage: (imageId: string) => void
  reorderImages: (imageIds: string[]) => void
  setCoverImage: (imageId: string) => void
  loadNote: (note: Note, images: ImageItem[]) => void
  reset: () => void

  // AI actions
  setAiPrompt: (prompt: string) => void
  setAiAspectRatio: (ratio: AspectRatio) => void
  setAiCount: (count: number) => void
  setAiGenerating: (v: boolean) => void
  setAiResults: (results: GeneratedImageItem[]) => void
  clearAiResults: () => void
}

const initialState = {
  noteId: null,
  title: '',
  content: null,
  images: [],
  coverImageId: null,
  isDirty: false,
  aiPrompt: '',
  aiAspectRatio: '3:4' as AspectRatio,
  aiCount: 2,
  aiGenerating: false,
  aiResults: [],
}

export const useEditorStore = create<EditorState>((set) => ({
  ...initialState,

  setNoteId: (id) => set({ noteId: id }),

  setTitle: (title) => set({ title, isDirty: true }),

  setContent: (content) => set({ content, isDirty: true }),

  addImage: (image) =>
    set((state) => ({
      images: [...state.images, image],
      isDirty: true,
    })),

  removeImage: (imageId) =>
    set((state) => ({
      images: state.images.filter((img) => img.id !== imageId),
      coverImageId:
        state.coverImageId === imageId ? null : state.coverImageId,
      isDirty: true,
    })),

  reorderImages: (imageIds) =>
    set((state) => {
      const imageMap = new Map(state.images.map((img) => [img.id, img]))
      const reordered = imageIds
        .map((id, index) => {
          const img = imageMap.get(id)
          return img ? { ...img, sortOrder: index } : null
        })
        .filter((img): img is ImageItem => img !== null)
      return { images: reordered, isDirty: true }
    }),

  setCoverImage: (imageId) => set({ coverImageId: imageId, isDirty: true }),

  loadNote: (note, images) =>
    set({
      noteId: note.id,
      title: note.title,
      content: note.content ? JSON.parse(note.content) : null,
      images,
      coverImageId: note.coverImageId,
      isDirty: false,
    }),

  reset: () => set({ ...initialState }),

  // AI actions
  setAiPrompt: (prompt) => set({ aiPrompt: prompt }),
  setAiAspectRatio: (ratio) => set({ aiAspectRatio: ratio }),
  setAiCount: (count) => set({ aiCount: count }),
  setAiGenerating: (v) => set({ aiGenerating: v }),
  setAiResults: (results) => set({ aiResults: results }),
  clearAiResults: () => set({ aiResults: [] }),
}))
