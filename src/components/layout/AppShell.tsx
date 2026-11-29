// App frame: 240px sidebar on desktop; sticky bottom tab bar on phones (< 700px). DESIGN.md › Layout.
import { FileUp, LayoutDashboard, List, Menu, MessageCircle, Settings, ShieldCheck, Tags, Users, type LucideIcon } from 'lucide-react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { Brand } from '@/components/brand'
import { ThemeSwitch } from '@/components/theme-switch'
import { Button } from '@/components/ui/button'
import { db } from '@/db/db'
import { resetIfFinished } from '@/pipeline/importRun'
import { cn } from '@/lib/utils'

type NavItem = { to: string; label: string; Icon: LucideIcon }
const NAV: NavItem[] = [
  { to: '/overview', label: 'Overview', Icon: LayoutDashboard },
  { to: '/people', label: 'People', Icon: Users },
  { to: '/entries', label: 'Entries', Icon: List },
  { to: '/ask', label: 'Ask', Icon: MessageCircle },
  { to: '/categories', label: 'Categories', Icon: Tags },
  { to: '/privacy', label: 'Privacy', Icon: ShieldCheck },
  { to: '/settings', label: 'Settings', Icon: Settings },
]
const TABS: NavItem[] = [...NAV.slice(0, 4), { to: '/more', label: 'More', Icon: Menu }]
const MORE_PATHS = ['/more', '/categories', '/privacy', '/settings']

/** People waiting for an answer = distinct payees with "ask" transactions (same count as the import summary). */
function usePeopleWaiting() {
  return (
    useLiveQuery(async () => {
      const keys = new Set<string>()
      await db.transactions
        .where('status')
        .equals('ask')
        .each((t) => keys.add(t.payeeKey ?? t.dedupeKey))
      return keys.size
    }) ?? 0
  )
}

function Count({ n, className }: { n: number; className?: string }) {
  if (!n) return null
  return (
    <b
      aria-label={`${n} waiting`}
      className={cn('rounded-full bg-primary px-[7px] py-1 text-xs leading-none font-semibold text-primary-foreground', className)}
    >
      {n}
    </b>
  )
}

function Sidebar({ waiting }: { waiting: number }) {
  const navigate = useNavigate()
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col gap-[26px] border-r border-sidebar-border bg-sidebar px-3.5 py-[22px] text-sidebar-foreground md:flex">
      <Brand className="px-2" />
      <nav aria-label="Main" className="flex flex-col gap-0.5">
        {NAV.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[15px] font-medium text-sidebar-muted transition-colors hover:bg-accent hover:text-sidebar-foreground [&_svg]:size-[18px]',
                isActive && 'bg-sidebar-accent font-semibold text-sidebar-accent-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
              )
            }
          >
            <Icon aria-hidden="true" />
            <span>{label}</span>
            {to === '/people' && <Count n={waiting} className="ml-auto" />}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto flex flex-col gap-3">
        <ThemeSwitch className="w-full" />
        <Button className="w-full" onClick={() => {
            resetIfFinished()
            navigate('/add')
          }}>
          <FileUp aria-hidden="true" />
          Add statement
        </Button>
      </div>
    </aside>
  )
}

function TabBar({ waiting }: { waiting: number }) {
  const { pathname } = useLocation()
  return (
    <nav
      aria-label="Main"
      className="sticky bottom-0 z-10 flex border-t border-border bg-card px-1 pt-1.5 pb-[max(14px,env(safe-area-inset-bottom))] md:hidden"
    >
      {TABS.map(({ to, label, Icon }) => {
        const on = to === '/more' ? MORE_PATHS.includes(pathname) : pathname.startsWith(to)
        return (
          <NavLink
            key={to}
            to={to}
            aria-current={on ? 'page' : undefined}
            className={cn(
              'relative flex flex-1 flex-col items-center gap-0.5 pt-1 text-xs font-medium text-muted-foreground [&_svg]:size-[22px]',
              on && 'font-semibold text-primary',
            )}
          >
            <Icon aria-hidden="true" />
            <span>{label}</span>
            {to === '/people' && <Count n={waiting} className="absolute top-0 left-[54%] px-1.5 py-0.5 text-[11px]" />}
          </NavLink>
        )
      })}
    </nav>
  )
}

export function AppShell() {
  const waiting = usePeopleWaiting()
  return (
    <div className="flex min-h-dvh flex-col md:grid md:grid-cols-[240px_minmax(0,1fr)]">
      <Sidebar waiting={waiting} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Outlet />
      </div>
      <TabBar waiting={waiting} />
    </div>
  )
}
