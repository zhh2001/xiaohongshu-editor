import { useEditorStore } from '@/stores/useEditorStore'
import { apiPut } from '@/api/client'
import { useState } from 'react'

export function SaveButton() {
  const noteId = useEditorStore((s) => s.noteId)
  const title = useEditorStore((s) => s.title)
  const content = useEditorStore((s) => s.content)
  const coverImageId = useEditorStore((s) => s.coverImageId)
  const isDirty = useEditorStore((s) => s.isDirty)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const handleSave = async () => {
    if (!noteId || !isDirty) return
    setSaving(true)
    try {
      await apiPut(`/api/notes/${noteId}`, {
        title,
        content: content ? JSON.stringify(content) : null,
        coverImageId,
      })
      useEditorStore.setState({ isDirty: false })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (err) {
      alert(err instanceof Error ? err.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  return (
    <button
      type="button"
      onClick={handleSave}
      disabled={saving}
      className={`px-4 py-1.5 text-sm rounded-full font-medium transition-all
        ${saved
          ? 'bg-green-500 text-white'
          : isDirty
            ? 'bg-[var(--color-brand)] text-white hover:bg-[var(--color-brand-hover)]'
            : 'bg-gray-200 text-gray-400 cursor-not-allowed'
        }`}
    >
      {saving ? '保存中...' : saved ? '✓ 已保存' : '保存草稿'}
    </button>
  )
}
