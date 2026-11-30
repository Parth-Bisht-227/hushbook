// Small shared building blocks from DESIGN.md: panel, icon heading, banner, empty state, progress, avatar.
import type { ComponentProps, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { initials } from '@/lib/format'
import { Hush, type HushPose } from '@/components/hush/Hush'

export function Panel({ className, ...props }: ComponentProps<'section'>) {
  return <section className={cn('min-w-0 rounded-[14px] border border-border bg-card px-4 py-4 md:px-5 md:py-[18px]', className)} {...props} />
}

export function PanelTitle({ className, ...props }: ComponentProps<'h2'>) {
  return <h2 className={cn('m-0 mb-3 font-display text-[19px] leading-snug font-semibold', className)} {...props} />
}

/** Icon + heading row ("ih"). tone: device (default), ok (green), bad (red). */
export function IconHeading({
  Icon,
  children,
  tone = 'device',
  className,
}: {
  Icon: LucideIcon
  children: ReactNode
  tone?: 'device' | 'ok' | 'bad'
  className?: string
}) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <Icon
        aria-hidden="true"
        className={cn(
          'size-[22px] shrink-0',
          tone === 'device' && 'text-device-foreground',
          tone === 'ok' && 'text-primary',
          tone === 'bad' && 'text-destructive',
        )}
      />
      <h2 className="m-0 font-display text-[19px] leading-tight font-semibold md:text-[22px]">{children}</h2>
    </div>
  )
}

export function ProgressBar({ value, label, className }: { value: number; label: string; className?: string }) {
  return (
    <div
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn('h-2.5 w-full overflow-hidden rounded-[5px] bg-chart-track', className)}
    >
      <i className="block h-full rounded-[5px] bg-primary transition-[width] duration-300" style={{ width: `${value}%` }} />
    </div>
  )
}

export function Banner({ Icon, children, action, className }: { Icon: LucideIcon; children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-3 rounded-[14px] bg-device-soft px-4 py-3.5 md:flex-nowrap', className)}>
      <Icon aria-hidden="true" className="size-[18px] shrink-0 text-device-foreground" />
      <p className="m-0 min-w-0 flex-1">{children}</p>
      {action && <div className="w-full md:w-auto [&>button]:w-full md:[&>button]:w-auto">{action}</div>}
    </div>
  )
}

/** `hush` shows the mascot in that pose instead of the icon. */
export function EmptyState({ Icon, hush, title, children, actions }: { Icon?: LucideIcon; hush?: HushPose; title: ReactNode; children?: ReactNode; actions?: ReactNode }) {
  return (
    <section className="flex flex-col items-center gap-2.5 rounded-[14px] border border-border bg-card px-[18px] py-8 text-center md:px-6 md:py-12">
      {hush ? (
        <Hush pose={hush} size={96} className="mb-1" />
      ) : (
        Icon && (
          <span className="mb-1 grid size-[52px] place-items-center rounded-full bg-device-soft text-device-foreground">
            <Icon aria-hidden="true" className="size-6" />
          </span>
        )
      )}
      <h2 className="m-0 font-display text-2xl leading-tight font-semibold">{title}</h2>
      {children && <p className="m-0 mb-2 max-w-[46ch] text-muted-foreground">{children}</p>}
      {actions && <div className="flex w-full flex-col justify-center gap-2 md:w-auto md:flex-row">{actions}</div>}
    </section>
  )
}

export function Avatar({ name, small }: { name: string; small?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid shrink-0 place-items-center rounded-full bg-secondary font-display font-bold text-secondary-foreground',
        small ? 'size-[34px] text-[13px]' : 'size-11 text-[15px]',
      )}
    >
      {initials(name) || '?'}
    </span>
  )
}

/** The inline text link style ("link"). */
export const linkClass =
  'cursor-pointer font-medium text-primary underline decoration-1 underline-offset-[3px] bg-transparent border-0 p-0'
