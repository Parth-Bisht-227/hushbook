// The app icon (Hush, public/icon.svg) and the two-tone wordmark ("hush" in Leaf Green, "book" in ink).
import { cn } from '@/lib/utils'

/** Logo tile + wordmark. `twoTone` only in the sidebar and the Home header. */
export function Brand({ twoTone = true, className }: { twoTone?: boolean; className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <img src="/icon.svg" alt="Hushbook" width={28} height={28} className="size-7 shrink-0 rounded-[8px]" />
      <span aria-hidden="true" className="font-display text-[23px] leading-none font-semibold tracking-[-0.01em]">
        <span className={twoTone ? 'text-primary' : undefined}>hush</span>book
      </span>
    </div>
  )
}
