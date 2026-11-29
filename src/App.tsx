import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router'
import { Toaster } from '@/components/ui/sonner'
import { Brand } from '@/components/brand'
import { AppShell } from '@/components/layout/AppShell'
import { AiChip } from '@/components/ai-chip'
import { ThemeSwitch } from '@/components/theme-switch'
import AiLab from '@/pages/AiLab'
import MorePage from '@/pages/More'
import {
  AddStatementPage,
  AskPage,
  CategoriesPage,
  EntriesPage,
  OverviewPage,
  PeoplePage,
  PrivacyPage,
} from '@/pages/placeholders'

// First visit (no sidebar). The full Home screen comes in Phase B.
function Home() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-[1280px] flex-col gap-8 px-4 py-6 md:px-14 md:py-7">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <Brand />
        <div className="flex items-center gap-2">
          <ThemeSwitch className="hidden md:inline-flex" />
          <AiChip />
        </div>
      </header>
      <Link className="font-medium text-primary underline underline-offset-[3px]" to="/overview">
        Open the app
      </Link>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/lab" element={<AiLab />} />
        <Route element={<AppShell />}>
          <Route path="/overview" element={<OverviewPage />} />
          <Route path="/people" element={<PeoplePage />} />
          <Route path="/entries" element={<EntriesPage />} />
          <Route path="/ask" element={<AskPage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/add" element={<AddStatementPage />} />
          <Route path="/more" element={<MorePage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster />
    </BrowserRouter>
  )
}
