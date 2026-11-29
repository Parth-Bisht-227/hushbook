// Page frame: title on the left, AI state chip (and actions) on the right. DESIGN.md › Layout.
import type { ReactNode } from 'react'
import { AiChip, type ChipKind } from '@/components/ai-chip'
import { cn } from '@/lib/utils'

export function Page({
  title,
  titleBefore,
  titleAfter,
  chip = 'ai',
  actions,
  children,
  className,
}: {
  title: ReactNode
  /** e.g. previous / next month buttons beside the title */
  titleBefore?: ReactNode
  titleAfter?: ReactNode
  chip?: ChipKind | null
  actions?: ReactNode
  children?: ReactNode
  className?: string
}) {
  return (
    <main className={cn('flex min-w-0 flex-1 flex-col gap-4 px-4 pt-4 pb-5 md:gap-[22px] md:px-10 md:pt-[26px] md:pb-10', className)}>
      <header className="@container/page flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-1.5 md:gap-2.5">
          {titleBefore}
          <h1 className="m-0 truncate font-display text-[21px] leading-tight font-semibold md:text-[28px]">{title}</h1>
          {titleAfter}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {actions}
          {chip && <AiChip kind={chip} />}
        </div>
      </header>
      {children}
    </main>
  )
}

/** Placeholder body for screens not built yet. */
export function ComingSoon({ what }: { what: string }) {
  return (
    <section className="rounded-[14px] border border-border bg-card p-5 text-muted-foreground">
      {what} is being built in the next phase.
    </section>
  )
}
