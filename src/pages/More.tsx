// Phone only: the "More" tab holds Categories, Privacy, Settings, Appearance and the brand line (DESIGN.md).
import { ChevronRight, FileUp, Settings, ShieldCheck, Tags } from 'lucide-react'
import { Link, Navigate } from 'react-router'
import { Brand } from '@/components/brand'
import { Page } from '@/components/layout/Page'
import { ThemeSwitch } from '@/components/theme-switch'
import { resetIfFinished } from '@/pipeline/importRun'

const LINKS = [
  { to: '/add', label: 'Add statement', Icon: FileUp },
  { to: '/categories', label: 'Categories', Icon: Tags },
  { to: '/privacy', label: 'Privacy', Icon: ShieldCheck },
  { to: '/settings', label: 'Settings: backup, theme, install', Icon: Settings },
]

export default function MorePage() {
  // Desktop has the sidebar; More only exists on phones.
  if (window.matchMedia('(min-width: 700px)').matches) return <Navigate to="/overview" replace />
  return (
    <Page title="More" chip="local">
      <nav aria-label="More" className="rounded-[14px] border border-border bg-card px-3.5">
        {LINKS.map(({ to, label, Icon }) => (
          <Link
            key={to}
            to={to}
            // a finished import (its result card) shouldn't greet the next statement
            onClick={() => to === '/add' && resetIfFinished()}
            className="flex items-center gap-3 border-t border-border py-3.5 font-medium first:border-t-0 [&_svg]:size-[18px]"
          >
            <Icon aria-hidden="true" className="text-primary" />
            <span className="flex-1">{label}</span>
            <ChevronRight aria-hidden="true" className="text-muted-foreground" />
          </Link>
        ))}
      </nav>
      <section className="flex flex-col gap-2.5 rounded-[14px] border border-border bg-card p-4">
        <h2 className="m-0 text-[15px] font-semibold">Appearance</h2>
        <ThemeSwitch labels className="w-full" />
      </section>
      <footer className="mt-auto flex flex-col items-center gap-2 pt-6 text-center text-[13px] text-muted-foreground">
        <Brand />
        <p className="m-0">Private by design: your statement never leaves this device.</p>
        <p className="m-0">Spending insights, not financial advice.</p>
      </footer>
    </Page>
  )
}
