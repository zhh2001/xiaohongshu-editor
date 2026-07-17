import { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useEditorStore } from '@/stores/useEditorStore'
import { apiGet, apiPost } from '@/api/client'
import { TitleInput } from '@/components/TitleInput'
import { RichTextEditor } from '@/components/RichTextEditor'
import { ImageGrid } from '@/components/ImageGrid'
import { AIImagePanel } from '@/components/AIImagePanel'
import { SaveButton } from '@/components/SaveButton'
import type { NoteDetail, Note } from '@/types'

export function EditorPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const loadNote = useEditorStore((s) => s.loadNote)
  const setNoteId = useEditorStore((s) => s.setNoteId)
  const reset = useEditorStore((s) => s.reset)
  const noteId = useEditorStore((s) => s.noteId)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function init() {
      setLoading(true)
      setError(null)

      try {
        if (id) {
          // 编辑已有笔记：加载笔记详情
          const res = await apiGet<{ data: NoteDetail }>(`/api/notes/${id}`)
          if (!cancelled) {
            loadNote(res.data.note, res.data.images)
          }
        } else {
          // 新建笔记：先重置 store，再创建笔记
          reset()
          const res = await apiPost<{ data: Note }>('/api/notes', { title: '' })
          if (!cancelled) {
            setNoteId(res.data.id)
            // 替换 URL 为 /editor/:id 但不刷新页面
            navigate(`/editor/${res.data.id}`, { replace: true })
          }
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : '加载失败'
          setError(msg)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    init()
    return () => { cancelled = true }
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- 错误状态 ----
  if (error) {
    return (
      <div className="max-w-[800px] mx-auto py-20 px-4 text-center">
        <div className="text-red-500 text-lg mb-4">⚠️ {error}</div>
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-[var(--color-brand)] text-white rounded-full text-sm"
        >
          重试
        </button>
        <div className="mt-4">
          <Link to="/" className="text-sm text-gray-400 hover:underline">
            返回首页新建笔记
          </Link>
        </div>
      </div>
    )
  }

  // ---- 加载状态 ----
  if (loading) {
    return (
      <div className="max-w-[800px] mx-auto py-8 px-4">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-48" />
          <div className="h-40 bg-gray-200 rounded" />
          <div className="h-64 bg-gray-200 rounded" />
        </div>
      </div>
    )
  }

  // ---- 编辑器 ----
  return (
    <div className="min-h-screen bg-[#f5f5f5]">
      {/* 顶部工具栏 */}
      <header className="sticky top-0 z-10 bg-white border-b border-gray-200">
        <div className="max-w-[800px] mx-auto px-4 h-12 flex items-center justify-between">
          <h1 className="text-sm font-bold text-gray-900">小红书笔记编辑器</h1>
          <div className="flex items-center gap-3">
            <Link
              to="/drafts"
              className="text-sm text-gray-500 hover:text-gray-700 transition-colors"
            >
              草稿箱
            </Link>
            <SaveButton />
          </div>
        </div>
      </header>

      {/* 编辑区域 */}
      <main className="max-w-[800px] mx-auto py-6 px-4 space-y-6">
        {/* 封面图区 */}
        <section className="bg-white rounded-xl border border-gray-200 p-4">
          <h3 className="text-sm font-medium text-gray-500 mb-3">封面图</h3>
          <CoverImageArea />
        </section>

        {/* 标题 */}
        <section className="bg-white rounded-xl border border-gray-200 p-4">
          <TitleInput />
        </section>

        {/* 富文本正文 */}
        <section className="bg-white rounded-xl border border-gray-200 p-4">
          <h3 className="text-sm font-medium text-gray-500 mb-3">正文</h3>
          <RichTextEditor />
        </section>

        {/* 图片区 */}
        <section className="bg-white rounded-xl border border-gray-200 p-4">
          <ImageGrid />
        </section>

        {/* AI 生图面板 */}
        <section className="bg-white rounded-xl border border-gray-200 p-4">
          <AIImagePanel />
        </section>
      </main>
    </div>
  )
}

/** 封面图区域组件 */
function CoverImageArea() {
  const images = useEditorStore((s) => s.images)
  const coverImageId = useEditorStore((s) => s.coverImageId)

  const coverImage = images.find((img) => img.id === coverImageId)

  if (coverImage) {
    const imageUrl = `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'}/uploads/${coverImage.filename}`
    return (
      <div className="aspect-[3/4] max-h-[400px] mx-auto rounded-lg overflow-hidden bg-gray-100">
        <img
          src={imageUrl}
          alt="封面图"
          className="w-full h-full object-cover"
        />
      </div>
    )
  }

  return (
    <div className="aspect-[3/4] max-h-[400px] mx-auto rounded-lg border-2 border-dashed
                    border-gray-300 flex flex-col items-center justify-center text-gray-400">
      <span className="text-3xl mb-2">🖼️</span>
      <span className="text-sm">在下方图片区上传图片后，可设置封面</span>
    </div>
  )
}

