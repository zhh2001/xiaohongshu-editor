import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { EditorPage } from '@/pages/EditorPage'
import { DraftListPage } from '@/pages/DraftListPage'

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<EditorPage />} />
        <Route path="/editor/:id" element={<EditorPage />} />
        <Route path="/drafts" element={<DraftListPage />} />
      </Routes>
    </BrowserRouter>
  )
}
