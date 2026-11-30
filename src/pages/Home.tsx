// Home: the first visit, before any statement is imported (no sidebar yet). screens-v2 › Home.
import { CircleCheck, CloudUpload, Cpu, Download, FileUp, Lock, Moon, Sun } from 'lucide-react'
import { Navigate, useNavigate } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { Brand } from '@/components/brand'
import { Hush } from '@/components/hush/Hush'
import { IconHeading, linkClass, Panel, ProgressBar } from '@/components/blocks'
import { OpenStatementButton, TrySampleButton } from '@/components/statement-picker'
import { Button } from '@/components/ui/button'
import { RestoreBackup } from '@/components/restore-backup'
import { useDeviceStatus } from '@/ai/useDeviceStatus'
import { turnOnDeviceAi, useDownload } from '@/ai/download'
import { db } from '@/db/db'
import { useTheme } from '@/lib/theme'
import { getSetting } from '@/lib/settings'
import { Onboarding } from '@/components/onboarding/Onboarding'
import { useState } from 'react'

function ThemeToggle() {
  const [pref, setPref] = useTheme()
  const dark = pref === 'dark' || (pref === 'system' && document.documentElement.classList.contains('dark'))
  return (
    <Button
      variant="outline"
      size="icon"
      className="size-10 [&_svg]:size-5"
      aria-label="Switch light or dark theme"
      title="Switch theme"
      onClick={() => setPref(dark ? 'light' : 'dark')}
    >
      {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </Button>
  )
}

const FIRST_TIME =
  'First time only: Chrome downloads a few GB, about 10–20 minutes on a good connection (longer on slower ones). Hushbook works meanwhile.'

function AiCard() {
  const { status, refresh } = useDeviceStatus()
  const download = useDownload()
  const small = 'm-0 text-[13px] text-muted-foreground max-md:hidden'

  if (download.phase === 'running' || status === 'downloading') {
    const pct = download.phase === 'running' ? download.percent : null
    return (
      <Panel className="flex flex-col items-start gap-3 p-[18px] md:p-6">
        <IconHeading Icon={Cpu}>Downloading Gemini Nano</IconHeading>
        <ProgressBar value={pct || 3} label="Download progress" />
        <p className="m-0 tabular-nums">
          {pct ? <b>{pct}% </b> : pct === 0 ? <b>Starting… </b> : null}
          <span className="text-muted-foreground">· you can open your statement while this finishes</span>
        </p>
        {pct === null && (
          // after a reload Chrome keeps downloading, but this page no longer hears the progress
          <Button variant="outline" size="sm" onClick={() => turnOnDeviceAi().then(refresh)}>
            Show progress
          </Button>
        )}
        <p className="m-0 text-[14px] text-muted-foreground">{FIRST_TIME}</p>
      </Panel>
    )
  }
  if (status === 'available')
    return (
      <Panel className="flex flex-col items-start gap-3 p-[18px] md:p-6">
        <IconHeading Icon={CircleCheck} tone="ok">
          On-device AI is on
        </IconHeading>
        <p className="m-0">Gemini Nano runs in Chrome on this laptop. Unclear payments are read here, even offline, and never sent anywhere.</p>
      </Panel>
    )
  if (status === 'downloadable' || download.phase === 'failed')
    return (
      <Panel className="flex flex-col items-start gap-3 p-[18px] md:p-6">
        <IconHeading Icon={Cpu}>Turn on on-device AI</IconHeading>
        <p className="m-0">
          Chrome can run Google's Gemini Nano on this laptop, so Hushbook understands unclear payments without sending them anywhere. It's a
          one-time download, then works offline.
        </p>
        <p className="m-0 text-[14px] text-muted-foreground">{FIRST_TIME}</p>
        {download.phase === 'failed' && (
          <p className="m-0 w-full rounded-[10px] bg-destructive-soft px-3 py-2.5 text-destructive-text">
            The download didn't finish. Check your connection and free disk space, then try again.
          </p>
        )}
        <Button onClick={() => turnOnDeviceAi().then(refresh)}>
          <Download aria-hidden="true" />
          {download.phase === 'failed' ? 'Try again' : 'Turn on on-device AI'}
        </Button>
        <p className={small}>
          Not on Chrome on a laptop? Hushbook still works. Rules sort most payments, and you decide whether any shop name may go to Gemini.
        </p>
      </Panel>
    )
  if (status === null) return <div className="min-h-[200px] animate-pulse rounded-[14px] bg-muted" aria-label="Checking on-device AI" />
  return (
    <Panel className="flex flex-col items-start gap-3 p-[18px] md:p-6">
      <IconHeading Icon={Cpu}>On-device AI isn't available here</IconHeading>
      <p className="m-0">
        Hushbook still sorts most payments with rules and its shop list. For shops it doesn't know, it asks you before sending any shop name to
        Gemini.
      </p>
      <p className={small}>On a laptop with Chrome, everything is read on the device.</p>
    </Panel>
  )
}

const HOW = [
  ['Open your statement', 'Hushbook turns it into a list of payments with categories, on this device.'],
  ['Categorize payments to people', 'Pick what payments to someone were for, and Hushbook files the rest the same way.'],
  ['Ask about your money', "You see and approve exactly what Gemini gets, before it's sent."],
]

/** /welcome: the intro again, from Settings. */
export function Welcome() {
  const navigate = useNavigate()
  return <Onboarding onDone={() => navigate('/')} />
}

export default function Home() {
  const count = useLiveQuery(() => db.transactions.count())
  const navigate = useNavigate()
  const [intro, setIntro] = useState(() => !getSetting('onboarded'))
  if (count) return <Navigate to="/overview" replace />
  if (count === undefined) return null
  if (intro) return <Onboarding onDone={() => setIntro(false)} />

  return (
    <div className="mx-auto flex min-h-dvh max-w-[1280px] flex-col gap-6 px-4 pt-[18px] pb-5 md:gap-8 md:px-14 md:pt-7 md:pb-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <Brand />
        <ThemeToggle />
      </header>

      <section className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="m-0 mt-2 mb-3.5 max-w-[22ch] font-display text-[31px] leading-[1.12] font-semibold tracking-[-0.015em] text-balance md:text-[44px]">
            Your spending is your business.
            <br />
            Not ours.
          </h1>
          <p className="m-0 max-w-[40ch] font-display text-lg leading-snug font-medium text-muted-foreground md:text-[22px]">
            Money talk, kept hush.
          </p>
        </div>
        <Hush pose="happy" size={140} className="shrink-0 [&_svg]:size-[84px] md:[&_svg]:size-[140px]" />
      </section>

      <div className="grid items-stretch gap-[22px] md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section className="flex flex-col gap-3 rounded-2xl border-2 border-dashed border-input bg-card p-5 md:p-7">
          <IconHeading Icon={FileUp}>Open your bank statement</IconHeading>
          <p className="m-0 max-w-[52ch] text-muted-foreground">
            Download it from your bank's app or net banking (PDF, CSV or Excel). It's opened right here and never sent to a server.
          </p>
          <div className="flex flex-wrap gap-2 [&>button]:flex-1 md:[&>button]:flex-none">
            <OpenStatementButton />
            <TrySampleButton />
          </div>
          <RestoreBackup onRestored={() => navigate('/overview')}>
            {(pick) => (
              <button type="button" className={`${linkClass} mt-0.5 w-fit text-[13px]`} onClick={pick}>
                Have a backup file? Restore it
              </button>
            )}
          </RestoreBackup>
        </section>
        <AiCard />
      </div>

      <ol className="m-0 grid list-none gap-3.5 p-0 md:grid-cols-3 md:gap-[22px]">
        {HOW.map(([title, text], i) => (
          <li key={title} className="flex items-start gap-3">
            <b className="grid size-[30px] shrink-0 place-items-center rounded-full bg-device-soft font-display text-[15px] text-device-foreground">{i + 1}</b>
            <div>
              <h3 className="m-0 mt-1 text-[17px] leading-snug font-semibold md:mt-[3px] md:mb-0.5">{title}</h3>
              <p className="m-0 text-[15px] text-muted-foreground max-md:hidden">{text}</p>
            </div>
          </li>
        ))}
      </ol>

      <section aria-labelledby="why" className="flex flex-col gap-3 rounded-2xl bg-device-soft p-[18px] md:gap-3.5 md:px-7 md:py-[26px]">
        <h2 id="why" className="m-0 font-display text-xl leading-tight font-semibold text-device-foreground md:text-2xl">
          Why Hushbook is different
        </h2>
        <p className="m-0 max-w-[68ch] text-[15px] md:text-[17px]">
          Many money apps read your SMS, ask for your bank login, or upload your statement to their servers. Hushbook needs none of that. It
          sorts your money on your own device, and asks before anything goes to the cloud.
        </p>
        <div className="grid gap-3.5 md:grid-cols-2 md:gap-6">
          <div>
            <h3 className="m-0 mb-2 flex items-center gap-2 text-base font-semibold">
              <Lock aria-hidden="true" className="size-[18px] text-device-foreground" />
              Never leaves your device
            </h3>
            <ul className="m-0 flex flex-col gap-1 pl-5 text-[15px] md:text-base">
              <li>Your statement file</li>
              <li>Every payment and its amount</li>
              <li>Names and UPI IDs of people you paid</li>
              <li>Your account number</li>
            </ul>
          </div>
          <div>
            <h3 className="m-0 mb-2 flex items-center gap-2 text-base font-semibold">
              <CloudUpload aria-hidden="true" className="size-[18px] text-cloud-foreground" />
              Goes to Gemini only with your OK
            </h3>
            <ul className="m-0 flex flex-col gap-1 pl-5 text-[15px] md:text-base">
              <li>Your question, when you use Ask</li>
              <li>The totals Gemini asks for to answer it</li>
              <li>Shop names, only if on-device AI isn't available</li>
            </ul>
          </div>
        </div>
      </section>

      <footer className="mt-auto border-t border-border pt-3 text-[13px] text-muted-foreground">
        Spending insights, not financial advice · Works offline after the first visit · Open source, Apache-2.0
      </footer>
    </div>
  )
}
