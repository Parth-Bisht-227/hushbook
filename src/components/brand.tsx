// The Leaf book mark and the two-tone wordmark (DESIGN.md: "hush" in Leaf Green, "book" in ink).
import { cn } from '@/lib/utils'

export function LeafMark({ size = 22, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" className={className}>
      <path d="M30 53 C16 52 6 41 6 18 C20 18 30 28 30 53 Z" fill="currentColor" />
      <path d="M34 53 C48 52 58 41 58 18 C44 18 34 28 34 53 Z" fill="currentColor" />
      <path d="M32 53 V59" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      <path
        d="M27.5 48 C24 38 18 29 11 23 M36.5 48 C40 38 46 29 53 23"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** Logo tile + wordmark. `twoTone` only in the sidebar and the Home header. */
export function Brand({ twoTone = true, className }: { twoTone?: boolean; className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <span
        role="img"
        aria-label="Hushbook"
        className="grid size-8 place-items-center rounded-[9px] bg-primary text-primary-foreground"
      >
        <LeafMark />
      </span>
      <span aria-hidden="true" className="font-display text-[23px] leading-none font-semibold tracking-[-0.01em]">
        <span className={twoTone ? 'text-primary' : undefined}>hush</span>book
      </span>
    </div>
  )
}
