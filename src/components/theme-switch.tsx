// System / Light / Dark segmented control (DESIGN.md › Segmented control).
import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme, type ThemePref } from '@/lib/theme'
import { cn } from '@/lib/utils'

const OPTIONS: { value: ThemePref; label: string; title: string; Icon: typeof Sun; showLabel: boolean }[] = [
  { value: 'system', label: 'System', title: 'Match this device', Icon: Monitor, showLabel: true },
  { value: 'light', label: 'Light', title: 'Light', Icon: Sun, showLabel: false },
  { value: 'dark', label: 'Dark', title: 'Dark', Icon: Moon, showLabel: false },
]

export function ThemeSwitch({ labels = false, className }: { labels?: boolean; className?: string }) {
  const [pref, setPref] = useTheme()
  return (
    <div role="radiogroup" aria-label="Theme" className={cn('inline-flex w-fit gap-0.5 rounded-[11px] bg-muted p-[3px]', className)}>
      {OPTIONS.map(({ value, label, title, Icon, showLabel }) => {
        const on = pref === value
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={label}
            title={title}
            onClick={() => setPref(value)}
            className={cn(
              'inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold whitespace-nowrap text-muted-foreground transition-colors [&_svg]:size-4',
              on && 'bg-card text-foreground shadow-[0_1px_2px_rgba(0,0,0,.08)]',
            )}
          >
            <Icon aria-hidden="true" />
            {/* Mukta sits high in its line box: nudge the label down to the icon's centre */}
            {(showLabel || labels) && <span className="translate-y-[1.5px] leading-none">{label}</span>}
          </button>
        )
      })}
    </div>
  )
}
