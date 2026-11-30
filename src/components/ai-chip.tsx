// The AI state chip in every page header (DESIGN.md › Chips).
// Green (device) = work that stays here. Sunflower (cloud) = goes to Gemini; used only on Ask.
import { Cloud, Cpu, Lock } from 'lucide-react'
import { useDeviceStatus } from '@/ai/useDeviceStatus'
import { turnOnDeviceAi, useDownload } from '@/ai/download'
import { DEVICE_STATUS_LABEL } from '@/ai/device'
import { cn } from '@/lib/utils'

export type ChipKind = 'ai' | 'local' | 'cloud'

const base =
  'inline-flex h-[30px] shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold whitespace-nowrap md:h-8 md:px-3 md:text-sm [&_svg]:size-4'
const device = 'bg-device-soft text-device-foreground'
const cloud = 'bg-cloud-soft text-cloud-foreground shadow-[inset_0_0_0_1px_var(--cloud-border)]'

/** `wide`: use the long label only from xl, for long labels that would crowd a tablet header */
function Label({ desktop, phone, wide = false }: { desktop: string; phone: string; wide?: boolean }) {
  return (
    <>
      <span className={wide ? 'hidden xl:inline' : 'hidden md:inline'}>{desktop}</span>
      <span className={wide ? 'xl:hidden' : 'md:hidden'}>{phone}</span>
    </>
  )
}

/**
 * - `ai`: live on-device model state ("On-device AI ready" / "…off").
 * - `local`: the page only reads and writes this browser ("Stays on this device").
 * - `cloud`: answers come from Gemini (Ask only).
 */
export function AiChip({ kind = 'ai' }: { kind?: ChipKind }) {
  const { status, refresh } = useDeviceStatus()
  const download = useDownload()

  if (kind === 'cloud')
    return (
      <span className={cn(base, cloud)}>
        <Cloud aria-hidden="true" />
        <Label desktop="Answers come from Gemini (cloud)" phone="Gemini, cloud" />
      </span>
    )
  if (kind === 'local')
    return (
      <span className={cn(base, device)}>
        <Lock aria-hidden="true" />
        <Label desktop="Stays on this device" phone="On this device" />
      </span>
    )

  const ready = status === 'available'
  const downloading = status === 'downloading'
  // progress is known only while this page started (or reconnected to) the download: Chrome keeps
  // downloading after a reload, so the chip then offers to reconnect (a click, which Chrome needs)
  if (download.phase === 'running' || downloading) {
    const pct = download.phase === 'running' ? download.percent : null
    const hint = 'First time only: about 10–20 minutes on a good connection. Hushbook works meanwhile.'
    if (pct === null)
      return (
        <button
          type="button"
          className={cn(base, device, 'cursor-pointer hover:brightness-95')}
          title={hint}
          onClick={() => void turnOnDeviceAi().then(refresh)}
        >
          <Cpu aria-hidden="true" />
          <Label desktop="Downloading Gemini Nano · show progress" phone="Downloading" wide />
        </button>
      )
    return (
      <span className={cn(base, device)} aria-live="polite" title={hint}>
        <Cpu aria-hidden="true" />
        <span className="tabular-nums">
          <Label desktop={`Downloading Gemini Nano · ${pct ? `${pct}%` : 'starting'}`} phone={pct ? `Nano ${pct}%` : 'Downloading'} wide />
        </span>
      </span>
    )
  }
  return (
    <span
      className={cn(base, ready ? device : 'bg-muted text-muted-foreground')}
      aria-live="polite"
      title={status ? `Chrome's on-device model: ${DEVICE_STATUS_LABEL[status]} (${status})` : undefined}
    >
      <Cpu aria-hidden="true" />
      {status === null ? (
        <Label desktop="Checking on-device AI" phone="Checking" />
      ) : ready ? (
        <Label desktop="On-device AI ready" phone="On-device" />
      ) : (
        <Label desktop="On-device AI off" phone="Rules only" />
      )}
    </span>
  )
}
