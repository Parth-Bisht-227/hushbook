import { BrowserRouter, Link, Route, Routes } from 'react-router'
import { Toaster } from '@/components/ui/sonner'
import AiLab from '@/pages/AiLab'

function Home() {
  return (
    <main className="mx-auto max-w-3xl space-y-3 p-8">
      <h1 className="font-display text-4xl font-semibold">Hushbook</h1>
      <p className="text-muted-foreground">A private expense tracker that fills itself in from your bank statement.</p>
      <Link className="text-primary underline" to="/lab">
        Open AI Lab
      </Link>
    </main>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/lab" element={<AiLab />} />
      </Routes>
      <Toaster />
    </BrowserRouter>
  )
}
