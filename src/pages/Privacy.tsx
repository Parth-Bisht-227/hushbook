// Privacy: what was sent to Gemini (the receipt), what may be sent, your statements and a plain
// note about the cloud AI. Backup / restore / clear live in Settings (YourData is shared with it). Everything here reads this browser's own database.
import { useRef, useState, type ReactNode } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ChevronRight, Cloud, Cpu, LoaderCircle, Download, FileText, Lock, RotateCcw, Settings as SettingsIcon, Trash2, Upload } from "lucide-react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Page } from "@/components/layout/Page";
import { EmptyState, linkClass, Panel, PanelTitle } from "@/components/blocks";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { db, type ImportRecord, type Receipt } from "@/db/db";
import { clearEverything, exportBackup, readBackup, restoreBackup, type BackupInfo } from "@/db/backup";
import { getSetting, setSetting } from "@/lib/settings";
import { plural } from "@/lib/format";
import { cn } from "@/lib/utils";

const FEATURE: Record<Receipt["feature"], string> = {
  categorize: "Shop names",
  hints: "Suggestions for people",
  summary: "Month sentence",
  ask: "Ask",
};

// timestamps are stored in UTC: show them in this device's time zone
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const time = (iso: string) => `${day(iso)}, ${new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}`;

/** A yes/no question with two buttons, for things that can't be undone. */
function Confirm({
  open,
  onOpenChange,
  title,
  children,
  action,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  children: ReactNode;
  action: string;
  onConfirm: () => void | Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription asChild>
            <div className="text-[15px] text-muted-foreground">{children}</div>
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
                onOpenChange(false);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy && <LoaderCircle className="animate-spin" aria-hidden="true" />}
            {action}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ReceiptRow({ r }: { r: Receipt }) {
  const [open, setOpen] = useState(false);
  const cloud = r.inferenceSource === "in_cloud";
  return (
    <li className="flex flex-col gap-1 border-t border-border py-2.5 first:border-t-0">
      <div className="flex items-start gap-2.5">
        {cloud ? (
          <Cloud className="mt-0.5 size-[18px] shrink-0 text-cloud-foreground" aria-label="Sent to Gemini in the cloud" />
        ) : (
          <Cpu className="mt-0.5 size-[18px] shrink-0 text-device-foreground" aria-label="On this device" />
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">
            {FEATURE[r.feature]} · {cloud ? "sent to Gemini" : "on this device"}
          </span>
          <span className="text-[13px] text-muted-foreground tabular-nums">
            {time(r.time)} · {r.bytes.toLocaleString("en-IN")} bytes
            {r.items?.length ? ` · ${plural(r.items.length, "item")}` : ""}
          </span>
        </div>
        <button type="button" className={cn(linkClass, "shrink-0 text-[13px]")} onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? "Hide" : cloud ? "Exactly what was sent" : "What was read"}
        </button>
      </div>
      {open && (
        <pre className="m-0 ml-7 max-h-60 overflow-auto rounded-[10px] bg-muted p-2.5 font-mono text-xs whitespace-pre-wrap">
          {r.payloadPreview}
        </pre>
      )}
    </li>
  );
}

function Receipts() {
  const [cloudOnly, setCloudOnly] = useState(true);
  const [limit, setLimit] = useState(15);
  const all = useLiveQuery(() => db.receipts.orderBy("time").reverse().toArray()) ?? [];
  const list = all.filter((r) => !cloudOnly || r.inferenceSource === "in_cloud");
  const cloudCount = all.filter((r) => r.inferenceSource === "in_cloud").length;
  return (
    <Panel>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <PanelTitle className="mb-0">Privacy Receipt</PanelTitle>
        <div role="tablist" aria-label="Show" className="inline-flex gap-0.5 rounded-[11px] bg-muted p-[3px]">
          {(
            [
              [true, `Sent to Gemini (${cloudCount})`],
              [false, `Everything (${all.length})`],
            ] as const
          ).map(([v, label]) => (
            <button
              key={String(v)}
              type="button"
              role="tab"
              aria-selected={cloudOnly === v}
              onClick={() => setCloudOnly(v)}
              className={cn(
                "h-8 cursor-pointer rounded-lg px-2.5 text-[13px] font-semibold text-muted-foreground",
                cloudOnly === v && "bg-card text-foreground shadow-[0_1px_2px_rgba(0,0,0,.08)]",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="m-0 mb-2 text-[14px] text-muted-foreground">
        Every time AI ran: where, when, and the exact text. Cloud entries are exactly what left this browser.
      </p>
      {list.length ? (
        <>
          <ul className="m-0 list-none p-0">
            {list.slice(0, limit).map((r) => (
              <ReceiptRow key={r.id} r={r} />
            ))}
          </ul>
          {list.length > limit && (
            <button type="button" className={cn(linkClass, "mt-1 text-[14px]")} onClick={() => setLimit(limit + 30)}>
              Show more ({list.length - limit})
            </button>
          )}
        </>
      ) : (
        <p className="m-0 text-[15px]">{cloudOnly ? "Nothing has been sent to Gemini yet." : "No AI has run yet."}</p>
      )}
    </Panel>
  );
}

function Toggle({ label, sub, on, onChange }: { label: string; sub: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 border-t border-border py-3 first:border-t-0">
      <span className="flex flex-col">
        <span className="font-semibold">{label}</span>
        <span className="text-[14px] text-muted-foreground">{sub}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={on}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 size-5 shrink-0 cursor-pointer accent-[var(--cloud)]"
      />
    </label>
  );
}

export function WhatMayGo() {
  const [shops, setShops] = useState(() => getSetting("allowShopNames"));
  const [totals, setTotals] = useState(() => getSetting("allowAskTotals"));
  return (
    <Panel>
      <PanelTitle>What may go to Gemini</PanelTitle>
      <p className="m-0 mb-1 text-[14px] text-muted-foreground">
        Off means Hushbook shows you exactly what would be sent and asks first. People's names, UPI IDs, account numbers
        and your entries never go, whatever you choose here.
      </p>
      <Toggle
        label="Send shop names without asking"
        sub="Cleaned-up names of shops Gemini Nano couldn't place, so Gemini can categorize them."
        on={shops}
        onChange={(v) => {
          setShops(v);
          setSetting("allowShopNames", v);
        }}
      />
      <Toggle
        label="Send Ask totals without asking"
        sub="The totals Ask works out on this device to answer your question."
        on={totals}
        onChange={(v) => {
          setTotals(v);
          setSetting("allowAskTotals", v);
        }}
      />
    </Panel>
  );
}

function Statements() {
  const imports = useLiveQuery(async () => {
    const list = await db.imports.orderBy("importedAt").reverse().toArray();
    return Promise.all(list.map(async (i) => ({ i, now: await db.transactions.where("importId").equals(i.id!).count() })));
  });
  const byHand = useLiveQuery(() => db.transactions.filter((t) => t.importId === null).count()) ?? 0;
  const [removing, setRemoving] = useState<ImportRecord | null>(null);
  const [count, setCount] = useState(0);
  if (!imports) return null;
  return (
    <Panel>
      <PanelTitle>Your statements</PanelTitle>
      {imports.length === 0 && !byHand ? (
        <p className="m-0 text-[15px]">No statements added yet.</p>
      ) : (
        <ul className="m-0 list-none p-0">
          {imports
            .filter(({ now }) => now > 0)
            .map(({ i, now }) => (
              <li key={i.id} className="flex items-center gap-3 border-t border-border py-2.5 first:border-t-0">
                <FileText className="size-[18px] shrink-0 text-muted-foreground" aria-hidden="true" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-semibold">{i.fileName}</span>
                  <span className="text-[13px] text-muted-foreground">
                    Added {day(i.importedAt)} · {plural(now, "entry", "entries")}
                  </span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setRemoving(i);
                    setCount(now);
                  }}
                >
                  Remove
                </Button>
              </li>
            ))}
          {byHand > 0 && (
            <li className="flex items-center gap-3 border-t border-border py-2.5 first:border-t-0">
              <FileText className="size-[18px] shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="flex-1">
                <b>Added by hand</b> · <span className="text-muted-foreground">{plural(byHand, "entry", "entries")}</span>
              </span>
            </li>
          )}
        </ul>
      )}
      <Confirm
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Remove this statement?"
        action={`Remove ${plural(count, "entry", "entries")}`}
        onConfirm={async () => {
          const id = removing!.id!;
          await db.transaction("rw", db.transactions, db.imports, async () => {
            await db.transactions.where("importId").equals(id).delete();
            await db.imports.delete(id);
          });
          toast(`Removed ${removing!.fileName}`);
        }}
      >
        <p className="m-0">
          The {plural(count, "entry", "entries")} added from <b>{removing?.fileName}</b> will be deleted from this browser.
          Your answers stay, so adding the file again sorts it the same way. This can't be undone (unless you have a backup).
        </p>
      </Confirm>
    </Panel>
  );
}

export function YourData() {
  const file = useRef<HTMLInputElement>(null);
  const [restore, setRestore] = useState<BackupInfo | null>(null);
  const [clearing, setClearing] = useState(false);
  const entries = useLiveQuery(() => db.transactions.count()) ?? 0;
  return (
    <Panel>
      <PanelTitle>Your data</PanelTitle>
      <p className="m-0 mb-3 text-[14px] text-muted-foreground">
        It lives only in this browser. Clearing the browser's site data deletes it, so keep a backup file.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => exportBackup().then(() => toast("Backup file saved"))} disabled={!entries}>
          <Download aria-hidden="true" />
          Export backup
        </Button>
        <Button variant="outline" onClick={() => file.current?.click()}>
          <Upload aria-hidden="true" />
          Restore from backup
        </Button>
        <Button variant="outline" className="text-destructive" onClick={() => setClearing(true)}>
          <Trash2 aria-hidden="true" />
          Clear everything
        </Button>
        <input
          ref={file}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try {
              setRestore(await readBackup(f));
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Couldn't read that file.");
            }
          }}
        />
      </div>
      <Confirm
        open={!!restore}
        onOpenChange={(o) => !o && setRestore(null)}
        title="Restore this backup?"
        action="Replace and restore"
        onConfirm={async () => {
          await restoreBackup(restore!);
          toast(`Restored ${plural(restore!.entries, "entry", "entries")}`);
        }}
      >
        <p className="m-0">
          The backup{restore?.exportedAt ? ` from ${day(restore.exportedAt)}` : ""} has{" "}
          <b>{plural(restore?.entries ?? 0, "entry", "entries")}</b>. It replaces everything here now
          {entries ? ` (${plural(entries, "entry", "entries")})` : ""}.
        </p>
      </Confirm>
      <Confirm
        open={clearing}
        onOpenChange={setClearing}
        title="Clear everything?"
        action="Delete everything"
        onConfirm={async () => {
          await clearEverything();
          window.location.href = "/";
        }}
      >
        <p className="m-0">
          Deletes all {plural(entries, "entry", "entries")}, your answers, categories you made, the Privacy Receipt and
          your settings from this browser. This can't be undone. Export a backup first if you may want it back.
        </p>
      </Confirm>
    </Panel>
  );
}

function AboutCloud() {
  return (
    <Panel>
      <PanelTitle>About the AI</PanelTitle>
      <ul className="m-0 flex list-disc flex-col gap-2 pl-5 text-[15px]">
        <li>
          <b>No account, no server of ours.</b> Hushbook's developer never receives or stores your data. Statements are
          read and kept in this browser.
        </li>
        <li>
          <b>Gemini Nano</b> runs on this device (Chrome's built-in AI). What it reads never leaves.
        </li>
        <li>
          <b>Gemini in the cloud</b> (Google, through Firebase AI Logic) only gets what you approve: cleaned-up shop
          names, and for Ask your question with people's names replaced plus totals.
        </li>
        <li>
          Hushbook uses Google's free tier of the Gemini API. On the free tier, Google may use what's sent to improve its
          products, and people may review it. That's why you see everything before it goes. See the{" "}
          <a className={linkClass} href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer">
            Gemini API terms
          </a>{" "}
          and{" "}
          <a className={linkClass} href="https://firebase.google.com/support/privacy" target="_blank" rel="noreferrer">
            Firebase privacy
          </a>
          .
        </li>
        <li>App Check (reCAPTCHA by Google) checks requests come from the real Hushbook, so others can't use its AI.</li>
        <li>Spending insights, not financial advice.</li>
      </ul>
    </Panel>
  );
}

function SettingsLink() {
  return (
    <Link to="/settings" className="flex items-center gap-3 rounded-[14px] border border-border bg-card px-4 py-3.5 hover:bg-accent">
      <SettingsIcon className="size-[18px] shrink-0 text-primary" aria-hidden="true" />
      <span className="flex-1">
        <b className="font-semibold">Backup, restore and clear</b>
        <span className="block text-[14px] text-muted-foreground">In Settings</span>
      </span>
      <ChevronRight className="size-[18px] text-muted-foreground" aria-hidden="true" />
    </Link>
  );
}

export default function PrivacyPage() {
  const any = useLiveQuery(async () => (await db.transactions.count()) + (await db.receipts.count()));
  return (
    <Page title="Privacy" chip="local">
      <div className="flex items-start gap-3 rounded-[14px] bg-device-soft px-4 py-3.5 text-device-foreground">
        <Lock className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <p className="m-0">
          <b>Your statements never leave this device.</b> Below is everything any AI has read, everything sent to the
          cloud, and the controls for your data.
        </p>
      </div>
      {any === 0 ? (
        <EmptyState Icon={RotateCcw} title="Nothing here yet">
          Add a statement, or restore a backup in Settings. Every AI run will show up in the Privacy Receipt.
        </EmptyState>
      ) : (
        <div className="grid items-start gap-4 md:gap-[22px] xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-4 md:gap-[22px]">
            <Receipts />
            <WhatMayGo />
          </div>
          <div className="flex min-w-0 flex-col gap-4 md:gap-[22px]">
            <Statements />
            <AboutCloud />
            <SettingsLink />
          </div>
        </div>
      )}
      {any === 0 && <SettingsLink />}
    </Page>
  );
}
