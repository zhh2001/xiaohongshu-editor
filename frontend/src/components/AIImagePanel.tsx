import { useEditorStore } from '@/stores/useEditorStore'
import { apiPost, apiUpload } from '@/api/client'
import { AIImageResultCard } from '@/components/AIImageResultCard'
import { ASPECT_RATIOS, GENERATE_COUNT_OPTIONS } from '@/lib/constants'
import { useState } from 'react'
import type { GenerateImageResponse, ImageItem } from '@/types'

export function AIImagePanel() {
  const noteId = useEditorStore((s) => s.noteId)
  const prompt = useEditorStore((s) => s.aiPrompt)
  const aspectRatio = useEditorStore((s) => s.aiAspectRatio)
  const count = useEditorStore((s) => s.aiCount)
  const generating = useEditorStore((s) => s.aiGenerating)
  const results = useEditorStore((s) => s.aiResults)
  const setAiPrompt = useEditorStore((s) => s.setAiPrompt)
  const setAiAspectRatio = useEditorStore((s) => s.setAiAspectRatio)
  const setAiCount = useEditorStore((s) => s.setAiCount)
  const setAiGenerating = useEditorStore((s) => s.setAiGenerating)
  const setAiResults = useEditorStore((s) => s.setAiResults)
  const addImage = useEditorStore((s) => s.addImage)

  const [error, setError] = useState<string | null>(null)
  const [insertingMap, setInsertingMap] = useState<Record<number, boolean>>({})

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      setError('请输入图片描述')
      return
    }

    setError(null)
    setAiGenerating(true)
    setAiResults([])

    try {
      const res = await apiPost<{ data: GenerateImageResponse }>(
        '/api/ai/generate',
        { prompt: prompt.trim(), aspectRatio, count }
      )
      setAiResults(res.data.images)
    } catch (err) {
      const msg = err instanceof Error ? err.message : '生成失败'
      setError(msg)
    } finally {
      setAiGenerating(false)
    }
  }

  const handleInsert = async (index: number) => {
    if (!noteId) return

    const image = results[index]
    if (!image) return

    setInsertingMap((prev) => ({ ...prev, [index]: true }))

    try {
      // 从 AI 返回的 URL fetch 图片 → 转 Blob → 调上传接口
      const imgRes = await fetch(image.url)
      if (!imgRes.ok) throw new Error('下载图片失败')
      const blob = await imgRes.blob()

      const formData = new FormData()
      const ext = blob.type === 'image/png' ? 'png' : 'jpg'
      formData.append('file', blob, `ai-generated.${ext}`)

      const uploadRes = await apiUpload<{ data: ImageItem }>(
        `/api/notes/${noteId}/images`,
        formData
      )
      addImage(uploadRes.data)
    } catch (err) {
      alert(err instanceof Error ? err.message : '插入失败')
    } finally {
      setInsertingMap((prev) => ({ ...prev, [index]: false }))
    }
  }

  return (
    <div>
      {/* 标题栏 + 折叠开关 */}
      <h3 className="text-sm font-medium text-gray-500 mb-3">AI 文生图</h3>

      {/* 提示词输入 */}
      <div className="mb-3">
        <textarea
          value={prompt}
          onChange={(e) => setAiPrompt(e.target.value)}
          placeholder="输入提示词描述你想要的图片..."
          rows={3}
          maxLength={500}
          className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg
                     placeholder-gray-300 resize-none
                     focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]/20
                     focus:border-[var(--color-brand)]"
        />
        <div className="flex justify-between items-center mt-1">
          <span className="text-xs text-gray-400">{prompt.length}/500</span>
        </div>
      </div>

      {/* 参数选择 */}
      <div className="flex flex-wrap items-center gap-4 mb-3">
        {/* 比例 */}
        <div className="flex items-center gap-1">
          <span className="text-xs text-gray-400 mr-1">比例:</span>
          {ASPECT_RATIOS.map((r) => (
            <button
              key={r.value}
              type="button"
              onClick={() => setAiAspectRatio(r.value)}
              className={`px-2 py-1 text-xs rounded transition-colors ${
                aspectRatio === r.value
                  ? 'bg-[var(--color-brand)] text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {r.value}
            </button>
          ))}
        </div>

        {/* 数量 */}
        <div className="flex items-center gap-1">
          <span className="text-xs text-gray-400 mr-1">数量:</span>
          {GENERATE_COUNT_OPTIONS.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setAiCount(n)}
              className={`px-2 py-1 text-xs rounded transition-colors ${
                count === n
                  ? 'bg-[var(--color-brand)] text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      {/* 生成按钮 */}
      <button
        type="button"
        onClick={handleGenerate}
        disabled={generating || !prompt.trim()}
        className="w-full py-2 text-sm font-medium rounded-lg transition-all
                   bg-[var(--color-brand)] text-white
                   hover:bg-[var(--color-brand-hover)]
                   disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed"
      >
        {generating ? '生成中...' : '生成图片'}
      </button>

      {/* 错误提示 */}
      {error && (
        <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
          {error}
        </div>
      )}

      {/* 生成中骨架 */}
      {generating && (
        <div className="mt-4 grid grid-cols-4 gap-3">
          {Array.from({ length: count }).map((_, i) => (
            <div
              key={i}
              className="aspect-square rounded-lg bg-gray-200 animate-pulse"
            />
          ))}
        </div>
      )}

      {/* 生成结果 */}
      {!generating && results.length > 0 && (
        <div className="mt-4">
          <h4 className="text-xs font-medium text-gray-500 mb-2">
            生成结果（{results.length} 张）
          </h4>
          <div className="grid grid-cols-4 gap-3">
            {results.map((img, i) => (
              <AIImageResultCard
                key={i}
                imageUrl={img.url}
                width={img.width}
                height={img.height}
                onInsert={() => handleInsert(i)}
                inserting={!!insertingMap[i]}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
