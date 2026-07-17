import type { ImageItem } from '@/types'

interface ImageCardProps {
  image: ImageItem
  isCover: boolean
  onDelete: (id: string) => void
  onSetCover: (id: string) => void
}

export function ImageCard({ image, isCover, onDelete, onSetCover }: ImageCardProps) {
  const imageUrl = `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'}/uploads/${image.filename}`

  return (
    <div className="relative group aspect-square rounded-lg overflow-hidden bg-gray-100 border border-gray-200">
      <img
        src={imageUrl}
        alt={image.originalName}
        className="w-full h-full object-cover"
        loading="lazy"
      />

      {/* 封面标签 */}
      {isCover && (
        <span className="absolute top-1 left-1 px-1.5 py-0.5 text-[10px] font-medium
                         bg-[var(--color-brand)] text-white rounded">
          封面
        </span>
      )}

      {/* AI 标记 */}
      {image.isAiGenerated && (
        <span className="absolute top-1 right-1 text-xs" title={`AI 生成: ${image.aiPrompt}`}>
          🤖
        </span>
      )}

      {/* 悬停操作按钮 */}
      <div className="absolute inset-0 bg-black/40 flex items-center justify-center gap-2
                      opacity-0 group-hover:opacity-100 transition-opacity">
        {!isCover && (
          <button
            type="button"
            onClick={() => onSetCover(image.id)}
            className="px-2 py-1 text-xs bg-white text-gray-700 rounded
                       hover:bg-gray-100 transition-colors"
          >
            设封面
          </button>
        )}
        <button
          type="button"
          onClick={() => onDelete(image.id)}
          className="px-2 py-1 text-xs bg-white text-red-500 rounded
                     hover:bg-red-50 transition-colors"
        >
          删除
        </button>
      </div>
    </div>
  )
}
