// First-run intro: Hush explains the app in a few short cards. Step 2 starts the one-time Gemini Nano
// download (Chrome needs a click for that), so the model downloads while the rest of the intro is read.
// Shown once per browser (setting "onboarded"); Settings → "See the intro again" opens it at /welcome.
import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { ArrowLeft, ArrowRight, CircleCheck, Cpu, Download } from "lucide-react";
import { Brand } from "@/components/brand";
import { Hush, type HushPose } from "@/components/hush/Hush";
import { ProgressBar, linkClass } from "@/components/blocks";
import { Button } from "@/components/ui/button";
import { OpenStatementButton, TrySampleButton } from "@/components/statement-picker";
import { RestoreBackup } from "@/components/restore-backup";
import { useDeviceStatus } from "@/ai/useDeviceStatus";
import { turnOnDeviceAi, useDownload } from "@/ai/download";
import { setSetting } from "@/lib/settings";
import { cn } from "@/lib/utils";
import "./onboarding.css";

type StepId = "hello" | "brain" | "statement" | "people" | "ask" | "done";

/** Thin strip on the later steps while Nano downloads. */
function BrainStrip({ started }: { started: boolean }) {
  const { status } = useDeviceStatus();
  const download = useDownload();
  const running = download.phase === "running" || status === "downloading";
  if (!running && !(started && status === "available")) return null;
  const pct = download.phase === "running" ? download.percent : null;
  return (
    <div className="flex w-full items-center gap-3 rounded-full bg-device-soft px-3.5 py-2 text-[13px] font-semibold text-device-foreground" aria-live="polite">
      <Cpu className="size-4 shrink-0" aria-hidden="true" />
      {running ? (
        <>
          <span className="shrink-0 tabular-nums">Downloading my brain{pct ? ` · ${pct}%` : "…"}</span>
          <ProgressBar value={pct || 3} label="Gemini Nano download" className="h-1.5 min-w-0 flex-1" />
        </>
      ) : (
        <span>Brain ready ✓ Gemini Nano now runs on this device.</span>
      )}
    </div>
  );
}

export function Onboarding({ onDone }: { onDone: () => void }) {
  const navigate = useNavigate();
  const { status, refresh } = useDeviceStatus();
  const download = useDownload();
  // ?step=N opens a given card (handy for recording the demo)
  const [at, setAt] = useState(() => Number(new URLSearchParams(location.search).get("step")) || 0);
  const [dir, setDir] = useState<"next" | "back">("next");
  const [started, setStarted] = useState(false);

  // Nano step only where Chrome can run it (or is already getting it)
  const canNano = status === "downloadable" || status === "downloading" || status === "available" || download.phase !== "idle";
  const ids: StepId[] = ["hello", ...(canNano ? (["brain"] as const) : []), "statement", "people", "ask", "done"];
  const i = Math.min(at, ids.length - 1);
  const id = ids[i];
  const go = (to: number) => {
    setDir(to < i ? "back" : "next");
    setAt(Math.max(0, Math.min(ids.length - 1, to)));
  };
  const next = () => go(i + 1);
  /** Remember the intro was seen (also when leaving through a button on the last step). */
  const finish = () => setSetting("onboarded", true);

  const ready = status === "available";
  const downloading = download.phase === "running" || status === "downloading";
  const startDownload = () => {
    setStarted(true);
    void turnOnDeviceAi().then(refresh); // keeps going in the background; the strip shows progress
    next();
  };

  const steps: Record<StepId, { pose: HushPose; title: ReactNode; body: ReactNode; note?: ReactNode; actions?: ReactNode }> = {
    hello: {
      pose: "happy",
      title: "Hi, I'm Hush!",
      body: "I track your spending straight from your bank statement.",
      note: (
        <>
          Nothing leaves your device.
          <br />
          Keeping secrets is my thing.
        </>
      ),
      actions: (
        <Button size="lg" onClick={next}>
          Let's go
          <ArrowRight aria-hidden="true" />
        </Button>
      ),
    },
    brain: {
      pose: "talk",
      title: ready ? "My brain's already here" : "Let me get my brain",
      body: ready ? (
        <span className="inline-flex items-start gap-2">
          <CircleCheck className="mt-1 size-[18px] shrink-0 text-device-foreground" aria-hidden="true" />
          Good news: Gemini Nano already runs in this browser, so I read tricky payments right here, even offline.
        </span>
      ) : (
        "Turn on Gemini Nano and I can read tricky payments right here on your device, even offline."
      ),
      note:
        ready || downloading
          ? downloading
            ? "Downloading now. Keep exploring, I'll finish in the background."
            : undefined
          : (
              <>
                First time only: about 10–20 minutes.
                <br />
                Keep exploring, I'll download in the background.
              </>
            ),
      actions:
        ready || downloading ? undefined : (
          <>
            <Button size="lg" onClick={startDownload}>
              <Download aria-hidden="true" />
              Start download
            </Button>
            <Button size="lg" variant="ghost" onClick={next}>
              Maybe later
            </Button>
          </>
        ),
    },
    statement: {
      pose: "think",
      title: "Your statement stays put",
      body: "Grab one from your bank's app (PDF, CSV or Excel). Hushbook reads it on this device, and nothing gets uploaded. Not even to us.",
      note:
        status === "unsupported" || status === "unavailable"
          ? "This browser can't run on-device AI, so I'll use my rules and ask before any shop name goes to Gemini."
          : undefined,
    },
    people: {
      pose: "talk",
      title: "People are a mystery",
      body: "₹500 to a friend could be rent, biryani or a birthday gift. Tell me once, and I'll sort their future payments the same way.",
    },
    ask: {
      pose: "zip",
      title: "Ask me anything",
      body: "Gemini answers your money questions using only totals, with names swapped for stand-ins.",
      note: (
        <>
          Nothing goes without your OK,
          <br />
          and every send is listed in Privacy.
        </>
      ),
    },
    done: {
      pose: "happy",
      title: "You're all set!",
      body: "Take the sample data for a spin, or open your own statement.",
      actions: (
        // any way out of the last step counts as finishing the intro
        <div className="flex w-full flex-col items-center gap-3" onClickCapture={finish}>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row [&>button]:h-11">
            <TrySampleButton />
            <OpenStatementButton>Open my statement</OpenStatementButton>
          </div>
          <RestoreBackup
            onRestored={() => {
              finish();
              navigate("/overview");
            }}
          >
            {(pick) => (
              <button type="button" className={cn(linkClass, "text-[14px]")} onClick={pick}>
                Have a backup? Restore it
              </button>
            )}
          </RestoreBackup>
        </div>
      ),
    },
  };
  const s = steps[id];
  const last = id === "done";

  return (
    <div className="mx-auto flex min-h-dvh max-w-[620px] flex-col gap-5 px-4 pt-[18px] pb-[max(20px,env(safe-area-inset-bottom))] md:px-6 md:pt-7">
      <header className="flex items-center justify-between gap-4">
        <Brand />
        {!last && (
          <Button
            variant="ghost"
            onClick={() => {
              finish();
              onDone();
            }}
          >
            Skip intro
          </Button>
        )}
      </header>

      <main className="flex flex-1 flex-col items-center justify-center gap-5 py-2" aria-live="polite">
        {id !== "hello" && id !== "brain" && <BrainStrip started={started} />}
        <div key={id} className={cn("flex w-full flex-col items-center gap-5", dir === "next" ? "onb-next" : "onb-back")}>
          <Hush pose={s.pose} size={132} className="onb-pop [&_svg]:size-[112px] md:[&_svg]:size-[132px]" />
          <section className="onb-bubble w-full rounded-[20px] border border-border bg-card px-5 py-5 text-center shadow-sm md:px-8 md:py-7">
            <h1 className="m-0 mb-2 font-display text-[28px] leading-tight font-semibold tracking-[-0.01em] text-balance md:text-[34px]">{s.title}</h1>
            <p className="m-0 text-[17px] leading-snug text-balance md:text-[19px]">{s.body}</p>
            {s.note && <p className="m-0 mt-3 text-[15px] text-balance text-muted-foreground">{s.note}</p>}
          </section>
          {s.actions && <div className="flex w-full flex-wrap items-center justify-center gap-2">{s.actions}</div>}
        </div>
      </main>

      <footer className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <Button variant="outline" size="lg" onClick={() => go(i - 1)} className={cn("justify-self-start", i === 0 && "invisible")} aria-label="Back">
          <ArrowLeft aria-hidden="true" />
          <span className="max-sm:hidden">Back</span>
        </Button>
        <ol className="m-0 flex list-none items-center gap-1.5 p-0" aria-label={`Step ${i + 1} of ${ids.length}`}>
          {ids.map((sid, n) => (
            <li
              key={sid}
              className={cn("h-2 rounded-full transition-all duration-300", n === i ? "w-6 bg-primary" : "w-2 bg-border")}
              aria-hidden="true"
            />
          ))}
        </ol>
        {/* steps with their own buttons (hello, the download choice, the last one) don't need Next */}
        <Button size="lg" onClick={next} className={cn("justify-self-end", (s.actions || last) && "invisible")}>
          Next
          <ArrowRight aria-hidden="true" />
        </Button>
      </footer>
    </div>
  );
}
