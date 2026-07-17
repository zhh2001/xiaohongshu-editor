interface AIImageResultCardProps {
  imageUrl: string
  width: number
  height: number
  onInsert: () => void
  inserting: boolean
}

export function AIImageResultCard({
  imageUrl,
  width,
  height,
  onInsert,
  inserting,
}: AIImageResultCardProps) {
  return (
    <div className="relative group aspect-square rounded-lg overflow-hidden bg-gray-100 border border-gray-200">
      <img
        src={imageUrl}
        alt="AI 生成图片"
        className="w-full h-full object-cover"
        loading="lazy"
      />

      {/* 尺寸标签 */}
      <span className="absolute top-1 left-1 px-1.5 py-0.5 text-[10px] bg-black/50 text-white rounded">
        {width}×{height}
      </span>

      {/* 插入按钮 */}
      <div className="absolute inset-0 bg-black/40 flex items-center justify-center
                      opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={onInsert}
          disabled={inserting}
          className="px-3 py-1.5 text-xs bg-[var(--color-brand)] text-white rounded-full
                     hover:bg-[var(--color-brand-hover)] transition-colors
                     disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {inserting ? '插入中...' : '插入到笔记'}
        </button>
      </div>
    </div>
  )
}
