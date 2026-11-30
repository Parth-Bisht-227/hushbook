// "N shops need a category": the AI reads each shop's NAME and picks a category ("Sunrise Idli House"
// → Food & Dining). Gemini Nano does it on this device; where there is no on-device AI, the Privacy
// Preview shows the exact names and bytes first, and nothing goes to Gemini (cloud) until the user
// presses the sunflower button. Afterwards the results are shown: name → category.
import { useState } from 'react'
import { CloudUpload, Cpu, ListChecks, LoaderCircle, Store } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Hush } from '@/components/hush/Hush'
import { db } from '@/db/db'
import { categorizeShops, prepareShops, shopPayload, type ShopRun, type ShopToSend } from '@/ai/shops'
import { useDeviceStatus } from '@/ai/useDeviceStatus'
import { turnOnDeviceAi } from '@/ai/download'
import { byteSize } from '@/ai/receipt'
import { categoryColor } from '@/categorize/colors'
import { chooseShopCategory, pendingShops, type PendingShop } from '@/pipeline/pipeline'
import { CategoryPicker } from '@/components/category-picker'
import { getSetting, setSetting } from '@/lib/settings'
import { plural, titleCase } from '@/lib/format'
import { cn } from '@/lib/utils'

/** Shops still waiting for a category whose names can be used. */
function useWaitingShops(): ShopToSend[] | undefined {
  return useLiveQuery(async () => prepareShops(await pendingShops(db)).send)
}

const dialogClass = 'max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-[14px] bg-card sm:max-w-[560px]'

/** What the AI chose for each name. Names it wasn't sure about get a Choose button. */
function ResultList({ run }: { run: ShopRun }) {
  const cats = useLiveQuery(() => db.categories.toArray())
  const byId = new Map((cats ?? []).map((c) => [c.id, c]))
  const [picked, setPicked] = useState<Record<string, string>>({})
  const [choosing, setChoosing] = useState<ShopRun['answers'][number] | null>(null)
  return (
    <>
      <ul className="m-0 flex list-none flex-col rounded-[10px] border border-border p-0">
        {run.answers.map((a, i) => {
          const id = a.categoryId ?? picked[a.name]
          const cat = id ? byId.get(id) : undefined
          return (
            <li key={a.name} className={cn('flex min-h-12 items-center justify-between gap-3 px-3 py-2', i > 0 && 'border-t border-border')}>
              <span className="truncate font-medium">{a.name}</span>
              {cat ? (
                <span className="flex shrink-0 items-center gap-2 text-sm">
                  <i className="inline-block size-2.5 rounded-full" style={{ background: categoryColor(cat.id, cat.type) }} aria-hidden="true" />
                  {cat.name}
                  {!a.categoryId && <span className="text-muted-foreground">· yours</span>}
                </span>
              ) : (
                <span className="flex shrink-0 items-center gap-2 text-sm">
                  <span className="text-muted-foreground max-[380px]:hidden">Not sure</span>
                  <Button size="sm" variant="outline" onClick={() => setChoosing(a)}>
                    Choose
                  </Button>
                </span>
              )}
            </li>
          )
        })}
      </ul>
      {cats && (
        <CategoryPicker
          open={!!choosing}
          onOpenChange={(o) => !o && setChoosing(null)}
          cats={cats}
          direction={choosing?.income ? 'credit' : 'debit'}
          title="Choose a category"
          subtitle={choosing ? `${choosing.name} · also for its future payments` : undefined}
          onPick={async (categoryId) => {
            if (!choosing) return
            const n = await chooseShopCategory(db, choosing.payeeKeys, categoryId)
            setPicked((p) => ({ ...p, [choosing.name]: categoryId }))
            toast(`${choosing.name}: ${byId.get(categoryId)?.name ?? 'saved'} · ${plural(n, 'payment')}`)
          }}
        />
      )}
    </>
  )
}

function resultTitle(run: ShopRun) {
  if (!run.source) return "The AI didn't answer"
  const who = run.source === 'on_device' ? 'Gemini Nano' : 'Gemini'
  if (!run.categorized && run.unsure) return `${who} wasn't sure about ${plural(run.unsure, 'shop')}`
  return `${who} categorized ${plural(run.categorized, 'shop')}`
}

/** "See what it chose": the results of an AI run, after the fact. */
export function ShopResultsDialog({ run, open, onOpenChange }: { run: ShopRun; open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={dialogClass}>
        <DialogHeader className="text-left">
          <DialogTitle className="font-display text-[22px] leading-tight">{resultTitle(run)}</DialogTitle>
          <DialogDescription className="text-[15px] text-muted-foreground">
            {run.source === 'on_device' ? 'Read on this device from the shop names only.' : 'From the shop names only.'} Each
            choice also applies to that shop's future payments.
            {run.unsure ? ' Pick the ones it wasn’t sure about below.' : ''} You can change any of them in Entries.
          </DialogDescription>
        </DialogHeader>
        {run.source ? <ResultList run={run} /> : <p className="m-0">Try again in a moment.</p>}
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function SendShopsDialog({ shops, onClose, onChooseMyself }: { shops: ShopToSend[]; onClose: () => void; onChooseMyself?: () => void }) {
  const cats = useLiveQuery(() => db.categories.toArray())
  const [off, setOff] = useState<Set<string>>(new Set())
  const [always, setAlways] = useState(getSetting('allowShopNames'))
  const [showRaw, setShowRaw] = useState(false)
  const [busy, setBusy] = useState(false)
  const [run, setRun] = useState<ShopRun | null>(null)
  const chosen = shops.filter((s) => !off.has(s.payeeKey))
  const payload = cats ? shopPayload(chosen, cats) : ''
  const names = [...new Set(chosen.map((s) => s.name))]

  async function send() {
    if (!cats || !chosen.length) return
    if (!navigator.onLine) return void toast.error("You're offline. Sending names to Gemini needs the internet; try again once you're back online.")
    setBusy(true)
    setSetting('allowShopNames', always)
    const result = await categorizeShops(chosen, cats)
    setBusy(false)
    if (!result.source) toast.error("Gemini didn't answer. Nothing was changed; try again in a moment.")
    else setRun(result)
  }

  if (run) return <ShopResultsDialog run={run} open onOpenChange={(o) => !o && onClose()} />

  return (
    <Dialog open onOpenChange={(o) => !busy && !o && onClose()}>
      <DialogContent className={dialogClass}>
        <DialogHeader className="text-left">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-2">
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-cloud-soft px-2.5 py-1 text-[13px] font-semibold text-cloud-foreground">
                <CloudUpload className="size-4" aria-hidden="true" />
                Goes to Gemini (cloud)
              </span>
              <DialogTitle className="font-display text-[22px] leading-tight">
                Send {plural(names.length, 'shop name')} to Gemini?
              </DialogTitle>
            </div>
            <Hush pose="zip" size={64} className="mr-7 shrink-0" />
          </div>
          <DialogDescription className="text-[15px] text-muted-foreground">
            Gemini Nano isn't running in this browser right now, so Gemini (cloud) can tell what each shop sells from its
            name and pick a category. Only the names below are sent: no amounts, dates, people or account details.
            Untick any you'd rather keep.
          </DialogDescription>
        </DialogHeader>
        <ul className="m-0 flex list-none flex-col gap-1 rounded-[10px] p-3 ring-1 ring-cloud-border ring-inset">
          {shops.map((s) => (
            <li key={s.payeeKey}>
              <label className="flex cursor-pointer items-center gap-3 rounded-lg px-1.5 py-1.5 hover:bg-accent">
                <input
                  type="checkbox"
                  className="size-[18px] accent-[var(--primary)]"
                  checked={!off.has(s.payeeKey)}
                  onChange={(e) =>
                    setOff((prev) => {
                      const next = new Set(prev)
                      if (e.target.checked) next.delete(s.payeeKey)
                      else next.add(s.payeeKey)
                      return next
                    })
                  }
                />
                <mark className="sent">{s.name}</mark>
                <span className="ml-auto text-sm text-muted-foreground">{plural(s.count, 'payment')}</span>
              </label>
            </li>
          ))}
        </ul>
        <div>
          <button
            type="button"
            className="cursor-pointer text-sm font-semibold text-primary underline-offset-4 hover:underline"
            onClick={() => setShowRaw((v) => !v)}
            aria-expanded={showRaw}
          >
            {showRaw ? 'Hide' : 'See'} exactly what will be sent ({byteSize(payload).toLocaleString('en-IN')} bytes)
          </button>
          {showRaw && (
            <pre className="mt-2 max-h-56 overflow-auto rounded-[10px] bg-muted p-3 font-mono text-xs whitespace-pre-wrap">
              {payload}
            </pre>
          )}
        </div>
        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 size-[18px] accent-[var(--primary)]"
            checked={always}
            onChange={(e) => setAlways(e.target.checked)}
          />
          <span>
            Always send shop names without asking. <span className="text-muted-foreground">You can change this on Privacy.</span>
          </span>
        </label>
        <DialogFooter className="gap-2 sm:justify-end">
          {onChooseMyself ? (
            <Button variant="outline" onClick={onChooseMyself} disabled={busy}>
              Don't send, I'll choose
            </Button>
          ) : (
            <Button variant="outline" onClick={onClose} disabled={busy}>
              Don't send
            </Button>
          )}
          <Button variant="cloud" onClick={send} disabled={busy || !chosen.length}>
            {busy && <LoaderCircle className="animate-spin" aria-hidden="true" />}
            Send {plural(names.length, 'name')}
          </Button>
        </DialogFooter>
        <p className="m-0 text-[13px] text-muted-foreground">Logged in your Privacy Receipt with its exact bytes.</p>
      </DialogContent>
    </Dialog>
  )
}

/** Pick categories yourself, no AI: every shop still waiting, each with Choose. Nothing is sent. */
export function ChooseShopsDialog({ onClose }: { onClose: () => void }) {
  const shops = useLiveQuery(() => pendingShops(db))
  const cats = useLiveQuery(() => db.categories.toArray())
  const [choosing, setChoosing] = useState<PendingShop | null>(null)
  const name = (s: PendingShop) => titleCase(s.displayName)
  return (
      <Dialog open onOpenChange={(o) => !o && onClose()}>
        <DialogContent className={dialogClass}>
          <DialogHeader className="text-left">
            <DialogTitle className="font-display text-[22px] leading-tight">Choose categories yourself</DialogTitle>
            <DialogDescription className="text-[15px] text-muted-foreground">
              Nothing is sent anywhere. Each choice also applies to that shop's future payments, and you can change it
              later in Entries.
            </DialogDescription>
          </DialogHeader>
          {shops?.length ? (
            <ul className="m-0 flex list-none flex-col rounded-[10px] border border-border p-0">
              {shops.map((sh, i) => (
                <li key={sh.payeeKey} className={cn('flex min-h-12 items-center justify-between gap-3 px-3 py-2', i > 0 && 'border-t border-border')}>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-medium">{name(sh)}</span>
                    <span className="text-[13px] text-muted-foreground">
                      {plural(sh.count, sh.income ? 'payment in' : 'payment', sh.income ? 'payments in' : 'payments')}
                    </span>
                  </span>
                  <Button size="sm" variant="outline" onClick={() => setChoosing(sh)}>
                    Choose
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 text-[15px]">Every shop has a category now.</p>
          )}
          <DialogFooter>
            <Button onClick={onClose}>Done</Button>
          </DialogFooter>
          {cats && (
            <CategoryPicker
              open={!!choosing}
              onOpenChange={(o) => !o && setChoosing(null)}
              cats={cats}
              direction={choosing?.income ? 'credit' : 'debit'}
              subtitle={choosing ? `${name(choosing)} · also for its future payments` : undefined}
              onPick={async (categoryId) => {
                if (!choosing) return
                const n = await chooseShopCategory(db, [choosing.payeeKey], categoryId)
                toast(`${name(choosing)}: ${cats.find((c) => c.id === categoryId)?.name ?? 'saved'} · ${plural(n, 'payment')}`)
              }}
            />
          )}
        </DialogContent>
      </Dialog>
  )
}

type Mode =
  | { kind: 'idle' }
  | { kind: 'choose' } // picking categories yourself
  | { kind: 'nano'; shops: ShopToSend[] } // Gemini Nano is working
  | { kind: 'preview'; shops: ShopToSend[] } // the cloud Privacy Preview is open
  | { kind: 'results'; shops: ShopToSend[]; run: ShopRun }

/**
 * "N shops need a category" + the right button: Gemini Nano when it's ready (or can be loaded with
 * this click), else the cloud preview. While it works it keeps showing the shops it started with.
 */
export function WaitingShopsRow({ className }: { className?: string }) {
  const live = useWaitingShops()
  const { status } = useDeviceStatus()
  const [mode, setMode] = useState<Mode>({ kind: 'idle' })
  const shops = mode.kind === 'idle' || mode.kind === 'choose' ? live : mode.shops
  if (!shops?.length) return null
  const payments = shops.reduce((n, s) => n + s.count, 0)
  const canLoadNano = status === 'downloadable' || status === 'downloading'

  async function onDevice(list: ShopToSend[], load: boolean) {
    setMode({ kind: 'nano', shops: list })
    // the click lets Chrome load (or finish downloading) Gemini Nano
    if (load && !(await turnOnDeviceAi())) {
      toast.error("Gemini Nano couldn't start in this browser. You can send the names to Gemini instead.")
      return setMode({ kind: 'idle' })
    }
    const run = await categorizeShops(list, await db.categories.toArray())
    if (!run.source) {
      toast.error("Gemini Nano didn't answer. Try again in a moment.")
      return setMode({ kind: 'idle' })
    }
    setMode({ kind: 'results', shops: list, run })
  }

  const busy = mode.kind === 'nano'
  return (
    <div className={cn('flex flex-wrap items-center gap-3.5 rounded-[14px] border border-border bg-card px-4 py-3.5', className)}>
      <span className="grid size-[38px] shrink-0 place-items-center rounded-full bg-device-soft text-device-foreground">
        <Store className="size-[18px]" aria-hidden="true" />
      </span>
      <p className="m-0 min-w-0 flex-1">
        <b>
          {plural(shops.length, 'shop')} {shops.length === 1 ? 'needs' : 'need'} a category.
        </b>{' '}
        <span className="text-muted-foreground">
          {plural(payments, 'payment')}. AI can tell what a shop sells from its name, or you can pick them yourself.
        </span>
      </p>
      <div className="flex flex-wrap gap-2 max-md:w-full max-md:[&>*]:flex-1">
        {status === 'available' || canLoadNano || busy ? (
          <Button disabled={busy} onClick={() => void onDevice(shops, status !== 'available')}>
            {busy ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Cpu aria-hidden="true" />}
            {busy ? 'Asking Gemini Nano…' : 'Categorize on this device'}
          </Button>
        ) : null}
        {status !== 'available' && !busy && (
          <Button variant={canLoadNano ? 'outline' : 'default'} onClick={() => setMode({ kind: 'preview', shops })}>
            <Store aria-hidden="true" />
            {canLoadNano ? 'Use Gemini instead' : 'Review names for Gemini'}
          </Button>
        )}
        {!busy && (
          <Button variant="outline" onClick={() => setMode({ kind: 'choose' })}>
            <ListChecks aria-hidden="true" />
            Choose myself
          </Button>
        )}
      </div>
      {mode.kind === 'preview' && (
        <SendShopsDialog shops={mode.shops} onClose={() => setMode({ kind: 'idle' })} onChooseMyself={() => setMode({ kind: 'choose' })} />
      )}
      {mode.kind === 'choose' && <ChooseShopsDialog onClose={() => setMode({ kind: 'idle' })} />}
      {mode.kind === 'results' && (
        <ShopResultsDialog run={mode.run} open onOpenChange={(o) => !o && setMode({ kind: 'idle' })} />
      )}
    </div>
  )
}
