import { useEditorStore } from '@/stores/useEditorStore'
import { ImageCard } from '@/components/ImageCard'
import { apiDelete, apiUpload } from '@/api/client'
import { MAX_IMAGES, MAX_FILE_SIZE, ALLOWED_IMAGE_TYPES } from '@/lib/constants'
import { useRef, useState } from 'react'
import type { ImageItem } from '@/types'

export function ImageGrid() {
  const noteId = useEditorStore((s) => s.noteId)
  const images = useEditorStore((s) => s.images)
  const coverImageId = useEditorStore((s) => s.coverImageId)
  const addImage = useEditorStore((s) => s.addImage)
  const removeImage = useEditorStore((s) => s.removeImage)
  const reorderImages = useEditorStore((s) => s.reorderImages)
  const setCoverImage = useEditorStore((s) => s.setCoverImage)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState('')

  const sortedImages = [...images].sort((a, b) => a.sortOrder - b.sortOrder)

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    setUploading(true)
    const fileArray = Array.from(files)

    for (let i = 0; i < fileArray.length; i++) {
      const file = fileArray[i]
      setUploadProgress(`上传中 ${i + 1}/${fileArray.length}`)

      // 校验类型
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        alert(`文件 ${file.name} 类型不允许，仅支持 JPG/PNG/WebP`)
        continue
      }

      // 校验大小
      if (file.size > MAX_FILE_SIZE) {
        alert(`文件 ${file.name} 超过 20MB 限制`)
        continue
      }

      // 校验数量
      const currentCount = useEditorStore.getState().images.length
      if (currentCount >= MAX_IMAGES) {
        alert(`图片已达上限 ${MAX_IMAGES} 张`)
        break
      }

      try {
        const formData = new FormData()
        formData.append('file', file)
        const res = await apiUpload<{ data: ImageItem }>(
          `/api/notes/${noteId}/images`,
          formData
        )
        addImage(res.data)
      } catch (err) {
        const msg = err instanceof Error ? err.message : '上传失败'
        alert(`${file.name}: ${msg}`)
      }
    }

    setUploading(false)
    setUploadProgress('')
    // 重置 input 以允许重复选择同一文件
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleDelete = async (imageId: string) => {
    if (!noteId) return
    try {
      await apiDelete(`/api/notes/${noteId}/images/${imageId}`)
      removeImage(imageId)
    } catch (err) {
      alert(err instanceof Error ? err.message : '删除失败')
    }
  }

  const handleSetCover = (imageId: string) => {
    setCoverImage(imageId)
  }

  return (
    <div>
      {/* 标题栏 */}
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-medium text-gray-700">
          图片 ({images.length}/{MAX_IMAGES})
        </h3>
        {uploading && (
          <span className="text-xs text-gray-400">{uploadProgress}</span>
        )}
      </div>

      {/* 图片网格 */}
      <div className="grid grid-cols-4 gap-3">
        {sortedImages.map((image) => (
          <ImageCard
            key={image.id}
            image={image}
            isCover={image.id === coverImageId}
            onDelete={handleDelete}
            onSetCover={handleSetCover}
          />
        ))}

        {/* 上传按钮 */}
        {images.length < MAX_IMAGES && (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="aspect-square rounded-lg border-2 border-dashed border-gray-300
                       flex flex-col items-center justify-center gap-1
                       text-gray-400 hover:border-gray-400 hover:text-gray-500
                       transition-colors disabled:opacity-50"
          >
            <span className="text-2xl">+</span>
            <span className="text-xs">上传</span>
          </button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileSelect}
        className="hidden"
      />
    </div>
  )
}
