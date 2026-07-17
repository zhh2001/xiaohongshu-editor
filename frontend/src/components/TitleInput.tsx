import { useEditorStore } from '@/stores/useEditorStore'

export function TitleInput() {
  const title = useEditorStore((s) => s.title)
  const setTitle = useEditorStore((s) => s.setTitle)

  return (
    <textarea
      value={title}
      onChange={(e) => setTitle(e.target.value)}
      placeholder="请输入笔记标题..."
      rows={1}
      className="w-full text-2xl font-bold text-gray-900 placeholder-gray-300
                 border-none outline-none resize-none bg-transparent
                 leading-relaxed"
      onInput={(e) => {
        // 自动撑开高度
        const target = e.target as HTMLTextAreaElement
        target.style.height = 'auto'
        target.style.height = target.scrollHeight + 'px'
      }}
    />
  )
}
