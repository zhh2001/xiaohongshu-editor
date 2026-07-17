import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import { useEditorStore } from '@/stores/useEditorStore'
import { useRef } from 'react'

export function RichTextEditor() {
  const content = useEditorStore((s) => s.content)
  const setContent = useEditorStore((s) => s.setContent)
  const isExternalUpdate = useRef(false)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        codeBlock: false,
        blockquote: false,
        horizontalRule: false,
        strike: false,
      }),
      Placeholder.configure({
        placeholder: '开始写你的笔记内容...',
      }),
    ],
    content: content,
    onUpdate: ({ editor }) => {
      // 跳过外部触发的更新（如 loadNote），避免误标记 isDirty
      if (isExternalUpdate.current) {
        isExternalUpdate.current = false
        return
      }
      setContent(editor.getJSON())
    },
    editorProps: {
      attributes: {
        class:
          'prose prose-sm max-w-none min-h-[300px] px-4 py-3 ' +
          'border border-gray-200 rounded-lg bg-white ' +
          'focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]/20 ' +
          'focus:border-[var(--color-brand)]',
      },
    },
  })

  // 监听外部内容变更（loadNote），同步到编辑器
  const prevContentRef = useRef(content)
  if (editor && !editor.isDestroyed && content !== prevContentRef.current) {
    prevContentRef.current = content
    const currentStr = JSON.stringify(editor.getJSON())
    const newStr = JSON.stringify(content)
    if (newStr && currentStr !== newStr) {
      isExternalUpdate.current = true
      editor.commands.setContent(content)
    }
  }

  if (!editor) {
    return (
      <div className="min-h-[300px] border border-gray-200 rounded-lg bg-gray-50 animate-pulse" />
    )
  }

  return (
    <div className="rich-text-editor">
      {/* 工具栏 */}
      <div className="flex items-center gap-1 px-2 py-2 border border-b-0 border-gray-200 rounded-t-lg bg-gray-50">
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={`px-2 py-1 text-sm rounded hover:bg-gray-200 transition-colors ${
            editor.isActive('bold')
              ? 'bg-gray-200 text-gray-900 font-bold'
              : 'text-gray-600'
          }`}
          title="加粗"
        >
          <strong>B</strong>
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={`px-2 py-1 text-sm rounded hover:bg-gray-200 transition-colors ${
            editor.isActive('italic')
              ? 'bg-gray-200 text-gray-900'
              : 'text-gray-600'
          }`}
          title="斜体"
        >
          <em>I</em>
        </button>
        <div className="w-px h-5 bg-gray-300 mx-1" />
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={`px-2 py-1 text-sm rounded hover:bg-gray-200 transition-colors ${
            editor.isActive('bulletList')
              ? 'bg-gray-200 text-gray-900'
              : 'text-gray-600'
          }`}
          title="无序列表"
        >
          •≡
        </button>
      </div>
      {/* 编辑区 */}
      <EditorContent editor={editor} />
    </div>
  )
}
