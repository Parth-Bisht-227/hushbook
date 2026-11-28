// AI Lab: a developer page that proves the hybrid setup end to end.
// 1) on-device status + one-time download, 2) raw narration → JSON strictly on-device,
// 3) sanitized merchant names → category with PREFER_ON_DEVICE (cloud fallback),
// 4) a cloud call (checks AI Logic + App Check). All inputs here are synthetic.
import { useEffect, useState } from 'react'
import { Schema, type GenerativeModel } from 'firebase/ai'
import { Cpu, Cloud, Download, Play, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { cloudTextModel, rawTextModel, sanitizedModel } from '@/ai/models'
import { DEVICE_STATUS_LABEL, getDeviceStatus, type DeviceStatus } from '@/ai/device'

const SAMPLE_NARRATIONS = [
  'UPI/DR/600000100007/SWIGGY/YESB/swiggy.rzp@yesbank/Order',
  'UPI/DR/600000100014/ASHA VERMA/SBIN/9000012345@ybl/dinner',
  'NEFT-HDFCN52026112800001-ACME TECH PVT LTD-SALARY NOV',
]
const SAMPLE_MERCHANTS = ['Swiggy', 'Uber India', 'Airtel Prepaid', 'Decathlon']
const CATEGORIES = ['Food & dining', 'Groceries', 'Transport', 'Bills & utilities', 'Shopping', 'Health', 'Entertainment', 'Other'] as const

// --- Task 1: parse a raw narration (ONLY_ON_DEVICE) ---
const parseJsonSchema = {
  type: 'object',
  properties: {
    channel: { type: 'string', enum: ['UPI', 'NEFT', 'IMPS', 'RTGS', 'ATM', 'POS', 'NACH', 'CHARGES', 'OTHER'] },
    counterpartyName: { type: 'string' },
    payeeKind: { type: 'string', enum: ['merchant', 'person', 'unknown'] },
    note: { type: 'string' },
  },
  required: ['channel', 'counterpartyName', 'payeeKind', 'note'],
}
const PARSE_SYSTEM =
  'You read one Indian bank statement narration and extract fields. counterpartyName is the payee as written ("" if none). ' +
  'payeeKind is merchant for businesses, person for individuals, unknown if unsure. note is any remark ("" if none). Reply only with JSON.'

// --- Task 2: categorize sanitized business names (PREFER_ON_DEVICE) ---
const catJsonSchema = {
  type: 'object',
  properties: {
    results: {
      type: 'array',
      items: {
        type: 'object',
        properties: { name: { type: 'string' }, category: { type: 'string', enum: [...CATEGORIES] } },
        required: ['name', 'category'],
      },
    },
  },
  required: ['results'],
}
const catSchema = Schema.object({
  properties: {
    results: Schema.array({
      items: Schema.object({
        properties: { name: Schema.string(), category: Schema.enumString({ enum: [...CATEGORIES] }) },
      }),
    }),
  },
})
const CAT_SYSTEM = 'You assign each Indian business name to one spending category. Reply only with JSON.'

type RunResult = { source?: string; ms: number; text?: string; error?: string }

async function timed(model: GenerativeModel, prompt: string): Promise<RunResult> {
  const t0 = performance.now()
  try {
    const result = await model.generateContent(prompt)
    return {
      source: result.response.inferenceSource,
      ms: Math.round(performance.now() - t0),
      text: result.response.text(),
    }
  } catch (e) {
    return { ms: Math.round(performance.now() - t0), error: e instanceof Error ? e.message : String(e) }
  }
}

function SourceBadge({ source }: { source?: string }) {
  if (!source) return null
  const onDevice = source === 'on_device'
  return (
    <Badge className={onDevice ? 'bg-device-soft text-device-foreground' : 'bg-cloud-soft text-cloud-foreground'}>
      {onDevice ? <Cpu className="size-3.5" /> : <Cloud className="size-3.5" />}
      {onDevice ? 'On this device' : 'Cloud'}
    </Badge>
  )
}

function ResultBox({ r }: { r?: RunResult }) {
  if (!r) return null
  return (
    <div className="mt-3 space-y-2">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <SourceBadge source={r.source} />
        <span className="tabular-nums">{r.ms} ms</span>
      </div>
      <pre className="max-h-64 overflow-auto rounded-md bg-muted p-3 font-mono text-xs whitespace-pre-wrap">
        {r.error ? `Error: ${r.error}` : r.text}
      </pre>
    </div>
  )
}

export default function AiLab() {
  const [status, setStatus] = useState<DeviceStatus>()
  const [progress, setProgress] = useState<number>()
  const [narration, setNarration] = useState(SAMPLE_NARRATIONS[0])
  const [busy, setBusy] = useState<string>()
  const [results, setResults] = useState<Record<string, RunResult>>({})

  const refresh = () => getDeviceStatus().then(setStatus)
  useEffect(() => {
    refresh()
  }, [])

  const parser = rawTextModel({ jsonSchema: parseJsonSchema, system: PARSE_SYSTEM })

  async function run(key: string, fn: () => Promise<RunResult>) {
    setBusy(key)
    const r = await fn()
    setResults((prev) => ({ ...prev, [key]: r }))
    setBusy(undefined)
    refresh()
  }

  async function prepareDevice() {
    // Must run from a click: Chrome only allows the model download after a user gesture.
    setProgress(0)
    try {
      await parser.initializeDeviceModel((p) => setProgress(Math.round(p * 100)))
    } finally {
      setProgress(undefined)
      refresh()
    }
  }

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 sm:p-8">
      <header className="space-y-1">
        <h1 className="font-display text-3xl font-semibold">AI Lab</h1>
        <p className="text-muted-foreground">Developer checks for hybrid inference. All inputs are synthetic.</p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>1 · On-device model</CardTitle>
          <CardDescription>Chrome's built-in model, used through Firebase AI Logic.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Badge variant="outline">{status ? DEVICE_STATUS_LABEL[status] : 'Checking…'}</Badge>
          <Button variant="outline" size="sm" onClick={refresh}>
            <RefreshCw /> Recheck
          </Button>
          <Button size="sm" onClick={prepareDevice} disabled={progress !== undefined || status === 'unsupported'}>
            <Download /> Prepare on-device model
          </Button>
          {progress !== undefined && <Progress value={progress} className="w-40" />}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>2 · Read a raw narration (on-device only)</CardTitle>
          <CardDescription>ONLY_ON_DEVICE: if the model is missing this fails instead of using the cloud.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_NARRATIONS.map((n) => (
              <Button key={n} variant={n === narration ? 'secondary' : 'ghost'} size="sm" onClick={() => setNarration(n)}>
                <span className="max-w-56 truncate font-mono text-xs">{n}</span>
              </Button>
            ))}
          </div>
          <Button className="mt-3" disabled={!!busy} onClick={() => run('parse', () => timed(parser, narration))}>
            <Play /> {busy === 'parse' ? 'Running…' : 'Parse on device'}
          </Button>
          <ResultBox r={results.parse} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>3 · Categorize business names (hybrid)</CardTitle>
          <CardDescription>PREFER_ON_DEVICE: on-device when ready, otherwise cloud. Input: {SAMPLE_MERCHANTS.join(', ')}.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            disabled={!!busy}
            onClick={() =>
              run('cat', () =>
                timed(
                  sanitizedModel({ schema: catSchema, jsonSchema: catJsonSchema, system: CAT_SYSTEM }),
                  `Categorize: ${JSON.stringify(SAMPLE_MERCHANTS)}`,
                ),
              )
            }
          >
            <Play /> {busy === 'cat' ? 'Running…' : 'Categorize'}
          </Button>
          <ResultBox r={results.cat} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>4 · Cloud check</CardTitle>
          <CardDescription>ONLY_IN_CLOUD with Gemini. Confirms AI Logic + App Check are set up.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            disabled={!!busy}
            onClick={() => run('cloud', () => timed(cloudTextModel(), 'Reply with one short friendly sentence about saving money.'))}
          >
            <Cloud /> {busy === 'cloud' ? 'Running…' : 'Call Gemini in the cloud'}
          </Button>
          <ResultBox r={results.cloud} />
        </CardContent>
      </Card>
    </main>
  )
}
