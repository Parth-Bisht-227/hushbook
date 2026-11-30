import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { Toaster } from '@/components/ui/sonner'
import { AppShell } from '@/components/layout/AppShell'
import Home, { Welcome } from '@/pages/Home'
import AddStatementPage from '@/pages/AddStatement'
import PeoplePage from '@/pages/People'
import AiLab from '@/pages/AiLab'
import MorePage from '@/pages/More'
import CategoriesPage from '@/pages/Categories'
import EntriesPage from '@/pages/Entries'
import PrivacyPage from '@/pages/Privacy'
import SettingsPage from '@/pages/Settings'
import AskPage from '@/pages/Ask'
import OverviewPage from '@/pages/Overview'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/welcome" element={<Welcome />} />
        <Route path="/lab" element={<AiLab />} />
        <Route element={<AppShell />}>
          <Route path="/overview" element={<OverviewPage />} />
          <Route path="/people" element={<PeoplePage />} />
          <Route path="/entries" element={<EntriesPage />} />
          <Route path="/ask" element={<AskPage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/add" element={<AddStatementPage />} />
          <Route path="/more" element={<MorePage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster />
    </BrowserRouter>
  )
}
