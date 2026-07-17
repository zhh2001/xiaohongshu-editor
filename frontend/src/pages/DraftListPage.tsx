import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiGet } from '@/api/client'
import type { NoteListItem } from '@/types'

export function DraftListPage() {
  const navigate = useNavigate()
  const [drafts, setDrafts] = useState<NoteListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function fetch() {
      setLoading(true)
      setError(null)
      try {
        const res = await apiGet<{ data: NoteListItem[] }>('/api/notes')
        if (!cancelled) {
          setDrafts(res.data)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : '加载失败')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }
    fetch()
    return () => { cancelled = true }
  }, [])

  return (
    <div className="min-h-screen bg-[#f5f5f5]">
      {/* 顶部栏 */}
      <header className="sticky top-0 z-10 bg-white border-b border-gray-200">
        <div className="max-w-[800px] mx-auto px-4 h-12 flex items-center justify-between">
          <h1 className="text-sm font-bold text-gray-900">草稿箱</h1>
          <Link
            to="/"
            className="text-sm text-[var(--color-brand)] hover:underline"
          >
            ← 返回编辑器
          </Link>
        </div>
      </header>

      <main className="max-w-[800px] mx-auto py-6 px-4">
        {/* 加载态 */}
        {loading && (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse flex items-center gap-4 p-4 bg-white rounded-xl border border-gray-200">
                <div className="w-16 h-16 bg-gray-200 rounded-lg" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-1/3" />
                  <div className="h-3 bg-gray-200 rounded w-1/4" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 错误态 */}
        {!loading && error && (
          <div className="text-center py-20">
            <div className="text-red-500 mb-4">⚠️ {error}</div>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-[var(--color-brand)] text-white rounded-full text-sm"
            >
              重试
            </button>
          </div>
        )}

        {/* 空列表 */}
        {!loading && !error && drafts.length === 0 && (
          <div className="text-center py-20">
            <div className="text-4xl mb-4">📝</div>
            <p className="text-gray-400 mb-4">暂无草稿</p>
            <button
              onClick={() => navigate('/')}
              className="px-4 py-2 bg-[var(--color-brand)] text-white rounded-full text-sm"
            >
              新建笔记
            </button>
          </div>
        )}

        {/* 草稿列表 */}
        {!loading && !error && drafts.length > 0 && (
          <div className="space-y-3">
            {drafts.map((draft) => (
              <button
                key={draft.id}
                type="button"
                onClick={() => navigate(`/editor/${draft.id}`)}
                className="w-full text-left flex items-center gap-4 p-4 bg-white rounded-xl
                           border border-gray-200 hover:border-gray-300 hover:shadow-sm
                           transition-all"
              >
                {/* 封面缩略图 */}
                <div className="w-16 h-16 flex-shrink-0 rounded-lg overflow-hidden bg-gray-100">
                  {draft.coverImageUrl ? (
                    <img
                      src={draft.coverImageUrl}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-300">
                      🖼️
                    </div>
                  )}
                </div>

                {/* 信息 */}
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-gray-900 truncate">
                    {draft.title || '无标题'}
                  </div>
                  <div className="text-xs text-gray-400 mt-1">
                    {formatDate(draft.updatedAt)}
                  </div>
                </div>

                {/* 箭头 */}
                <span className="text-gray-300 text-sm">→</span>
              </button>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr)
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const minutes = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days = Math.floor(diff / 86400000)

  if (minutes < 1) return '刚刚'
  if (minutes < 60) return `${minutes} 分钟前`
  if (hours < 24) return `${hours} 小时前`
  if (days < 7) return `${days} 天前`
  return date.toLocaleDateString('zh-CN')
}
