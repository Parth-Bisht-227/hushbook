// Entries: every payment, searchable. Tap one to change its category (just this one, or everyone
// paid by that name); add an entry by hand when a statement upload isn't worth it.
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { useLiveQuery } from "dexie-react-hooks";
import { Dialog as DialogPrimitive } from "radix-ui";
import { ChevronDown, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Page } from "@/components/layout/Page";
import { EmptyState, linkClass, Panel } from "@/components/blocks";
import { OpenStatementButton, TrySampleButton } from "@/components/statement-picker";
import { CategoryPicker } from "@/components/category-picker";
import { Button } from "@/components/ui/button";
import { db, type Payee, type Txn } from "@/db/db";
import type { Category } from "@/categorize/categories";
import { categoryColor } from "@/categorize/colors";
import type { Direction } from "@/core/types";
import { monthLabel, monthOf } from "@/insights/month";
import { channelLabel, entryName } from "@/lib/entry";
import { addManualEntry, deleteEntry, recategorize, updateManualEntry, type ManualInput } from "@/lib/manual";
import { plural, rupees } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useSheetStyle } from "@/lib/useKeyboardInset";

type Filter = "all" | "uncategorized" | "out" | "in" | "manual";
const FILTERS: [Filter, string][] = [
  ["all", "All"],
  ["uncategorized", "No category"],
  ["out", "Money out"],
  ["in", "Money in"],
  ["manual", "Added by hand"],
];
const today = () => new Date().toLocaleDateString("en-CA"); // yyyy-mm-dd in local time
const dayLabel = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

/** Bottom sheet on phones, centred dialog on laptops. */
function Sheet({ open, onOpenChange, title, children }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; children: ReactNode }) {
  const style = useSheetStyle(open);
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <DialogPrimitive.Content
          style={style}
          className={cn(
            "fixed z-50 flex flex-col gap-3.5 overflow-y-auto border border-border bg-background shadow-lg outline-none",
            "inset-x-0 bottom-0 max-h-[90dvh] rounded-t-[18px] px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]",
            "sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:max-h-[85dvh] sm:w-[520px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[16px] sm:p-5",
          )}
        >
          <div aria-hidden="true" className="mx-auto h-1 w-10 shrink-0 rounded-full bg-border sm:hidden" />
          <div className="flex items-center justify-between gap-3">
            <DialogPrimitive.Title className="m-0 font-display text-[20px] font-semibold">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
            <DialogPrimitive.Close className="grid size-9 cursor-pointer place-items-center rounded-full hover:bg-accent" aria-label="Close">
              <X className="size-5" />
            </DialogPrimitive.Close>
          </div>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function CategoryField({ cats, value, direction, onChange }: { cats: Category[]; value: string | null; direction: Direction; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const cat = value ? cats.find((c) => c.id === value) : undefined;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] border border-input bg-card px-3 text-left text-[16px] hover:border-primary"
      >
        <span className={cn("flex min-w-0 items-center gap-2", !cat && "text-muted-foreground")}>
          {cat && <span aria-hidden="true">{cat.emoji}</span>}
          <span className="truncate">{cat?.name ?? "Choose a category"}</span>
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
      <CategoryPicker open={open} onOpenChange={setOpen} cats={cats} direction={direction} onPick={onChange} />
    </>
  );
}

const field = "h-11 w-full rounded-[10px] border border-input bg-card px-3 text-[16px]";
const label = "flex flex-col gap-1.5 text-[14px] font-semibold";

/** Add (entry = null) or edit an entry made by hand. */
function ManualForm({ entry, cats, onDone }: { entry: Txn | null; cats: Category[]; onDone: () => void }) {
  const [direction, setDirection] = useState<Direction>(entry?.direction ?? "debit");
  const [amount, setAmount] = useState(entry ? String(entry.amount) : "");
  const [date, setDate] = useState(entry?.date ?? today());
  const [description, setDescription] = useState(entry?.narration ?? "");
  const [categoryId, setCategoryId] = useState<string | null>(entry?.categoryId ?? null);
  const [note, setNote] = useState(entry?.note ?? "");
  const value = Number(amount.replace(/[,₹\s]/g, ""));
  const ok = value > 0 && !!date && description.trim().length > 0;

  return (
    <form
      className="flex flex-col gap-3.5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!ok) return;
        const m: ManualInput = { date, amount: value, direction, description, categoryId, note };
        if (entry) await updateManualEntry(entry.id!, m);
        else await addManualEntry(m);
        toast(entry ? "Entry saved" : `Added ${rupees(value)} · ${description.trim()}`);
        onDone();
      }}
    >
      <div role="radiogroup" aria-label="Money in or out" className="grid grid-cols-2 gap-0.5 rounded-[11px] bg-muted p-[3px]">
        {(
          [
            ["debit", "Money out"],
            ["credit", "Money in"],
          ] as const
        ).map(([d, l]) => (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={direction === d}
            onClick={() => setDirection(d)}
            className={cn(
              "h-9 cursor-pointer rounded-lg text-[15px] font-semibold text-muted-foreground",
              direction === d && "bg-card text-foreground shadow-[0_1px_2px_rgba(0,0,0,.08)]",
            )}
          >
            {l}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className={label}>
          Amount (₹)
          <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="250" className={field} autoFocus={!entry} />
        </label>
        <label className={label}>
          Date
          <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} className={field} />
        </label>
      </div>
      <label className={label}>
        What was it?
        <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder={direction === "debit" ? "e.g. Chai with the team" : "e.g. Cash from Dad"} className={field} />
      </label>
      <div className={label}>
        Category
        <CategoryField cats={cats} value={categoryId} direction={direction} onChange={setCategoryId} />
      </div>
      <label className={label}>
        <span>
          Note <span className="font-normal text-muted-foreground">(optional)</span>
        </span>
        <input value={note} onChange={(e) => setNote(e.target.value)} className={field} />
      </label>
      <div className="flex flex-wrap gap-2 pt-1">
        <Button type="submit" disabled={!ok} className="flex-1">
          {entry ? "Save" : "Add entry"}
        </Button>
        {entry && (
          <Button
            type="button"
            variant="outline"
            className="text-destructive"
            onClick={async () => {
              await deleteEntry(entry.id!);
              toast("Entry deleted");
              onDone();
            }}
          >
            <Trash2 aria-hidden="true" />
            Delete
          </Button>
        )}
      </div>
    </form>
  );
}

/** An imported entry: change its category (just this one, or every payment to that payee). */
function ImportedEdit({ t, cats, payee, onDone }: { t: Txn; cats: Category[]; payee: Payee | undefined; onDone: () => void }) {
  const [all, setAll] = useState(false);
  const name = entryName(t, payee);
  const others = useLiveQuery(() => (t.payeeKey ? db.transactions.where("payeeKey").equals(t.payeeKey).filter((x) => x.direction === t.direction).count() : 0), [t.payeeKey]) ?? 0;
  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-col gap-1 rounded-[12px] bg-muted px-3.5 py-3">
        <div className="flex items-baseline justify-between gap-3">
          <b className="truncate">{name}</b>
          <b className={cn("tabular-nums", t.direction === "credit" && "text-money-in")}>
            {t.direction === "credit" ? "+" : "−"}
            {rupees(t.amount)}
          </b>
        </div>
        <span className="text-[14px] text-muted-foreground">
          {dayLabel(t.date)}
          {channelLabel(t) && ` · ${channelLabel(t)}`}
          {t.note && ` · “${t.note}”`}
        </span>
        <span className="font-mono text-[12px] break-all text-muted-foreground">{t.narration}</span>
      </div>
      <div className={label}>
        Category
        <CategoryField
          cats={cats}
          value={t.categoryId}
          direction={t.direction}
          onChange={async (id) => {
            const n = await recategorize(t, id, all);
            toast(`${cats.find((c) => c.id === id)?.name ?? "Saved"} · ${plural(n, "entry", "entries")}`);
            onDone();
          }}
        />
      </div>
      {t.payeeKey && others > 1 && (
        <label className="flex cursor-pointer items-center gap-2.5 text-[15px]">
          <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} className="size-5 accent-[var(--primary)]" />
          <span>
            Use it for all {others} {t.direction === "debit" ? "payments to" : "payments from"} {name}, and future ones
          </span>
        </label>
      )}
    </div>
  );
}

export default function EntriesPage() {
  const data = useLiveQuery(async () => {
    const [txns, cats, payees] = await Promise.all([db.transactions.toArray(), db.categories.toArray(), db.payees.toArray()]);
    return { txns, cats, payees: new Map(payees.map((p) => [p.key, p])) };
  });
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [month, setMonth] = useState("all");
  const [limit, setLimit] = useState(80);
  const [editing, setEditing] = useState<Txn | null>(null);
  const [adding, setAdding] = useState(false);

  const months = useMemo(() => [...new Set((data?.txns ?? []).map((t) => monthOf(t.date)))].sort().reverse(), [data?.txns]);
  const list = useMemo(() => {
    if (!data) return [];
    const catById = new Map(data.cats.map((c) => [c.id, c]));
    const query = q.trim().toLowerCase();
    return data.txns
      .filter((t) => month === "all" || monthOf(t.date) === month)
      .filter((t) =>
        filter === "uncategorized" ? t.status !== "done" : filter === "out" ? t.direction === "debit" : filter === "in" ? t.direction === "credit" : filter === "manual" ? t.importId === null : true,
      )
      .filter((t) => {
        if (!query) return true;
        const p = t.payeeKey ? data.payees.get(t.payeeKey) : undefined;
        const hay = [entryName(t, p), t.note, t.categoryId ? catById.get(t.categoryId)?.name : "", String(t.amount)].join(" ").toLowerCase();
        return hay.includes(query);
      })
      .sort((a, b) => b.date.localeCompare(a.date) || (b.id ?? 0) - (a.id ?? 0));
  }, [data, q, filter, month]);

  const add = (
    <Button size="sm" onClick={() => setAdding(true)}>
      <Plus aria-hidden="true" />
      <span className="max-sm:hidden">Add entry</span>
      <span className="sm:hidden">Add</span>
    </Button>
  );

  if (!data) return <Page title="Entries" chip="local" />;
  if (!data.txns.length)
    return (
      <Page title="Entries" chip="local" actions={add}>
        <EmptyState Icon={Search} title="No entries yet" actions={<><OpenStatementButton /><TrySampleButton /></>}>
          Open a bank statement, or add an entry by hand.
        </EmptyState>
        <Sheet open={adding} onOpenChange={setAdding} title="Add an entry">
          <ManualForm entry={null} cats={data.cats} onDone={() => setAdding(false)} />
        </Sheet>
      </Page>
    );

  const catById = new Map(data.cats.map((c) => [c.id, c]));
  const total = list.reduce((n, t) => n + (t.direction === "credit" ? t.amount : -t.amount), 0);

  return (
    <Page title="Entries" chip="local" actions={add}>
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap gap-2">
          <label className="flex h-10 min-w-0 flex-1 basis-56 items-center gap-2 rounded-[10px] border border-input bg-card px-3 focus-within:border-primary">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search names, notes, categories, amounts" aria-label="Search entries" className="min-w-0 flex-1 bg-transparent text-[16px] outline-none" />
            {q && (
              <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="cursor-pointer text-muted-foreground">
                <X className="size-4" />
              </button>
            )}
          </label>
          <span className="relative inline-flex w-fit">
            <select
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              aria-label="Month"
              className="h-10 cursor-pointer appearance-none rounded-[10px] border border-input bg-card pr-9 pl-3 text-[15px]"
            >
              <option value="all">All months</option>
              {months.map((m) => (
                <option key={m} value={m}>
                  {monthLabel(m)}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          </span>
        </div>
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] md:mx-0 md:px-0">
          {FILTERS.map(([f, l]) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={cn(
                "h-8 shrink-0 cursor-pointer rounded-full border border-border px-3 text-[14px] font-semibold whitespace-nowrap",
                filter === f ? "border-primary bg-device-soft text-device-foreground" : "bg-card text-muted-foreground",
              )}
            >
              {l}
            </button>
          ))}
        </div>
        <p className="m-0 text-[14px] text-muted-foreground tabular-nums">
          {plural(list.length, "entry", "entries")} · net {total < 0 ? "−" : "+"}
          {rupees(Math.round(Math.abs(total)))}
        </p>
      </div>

      <Panel className="px-2 py-1 md:px-3 md:py-2">
        {list.length === 0 && <p className="m-0 px-2 py-4 text-[15px] text-muted-foreground">Nothing matches.</p>}
        {list.slice(0, limit).map((t, i) => {
          const cat = t.categoryId ? catById.get(t.categoryId) : undefined;
          const header = i === 0 || list[i - 1].date !== t.date ? dayLabel(t.date) : null;
          return (
            <div key={t.id}>
              {header && <div className="px-2 pt-3 pb-1 text-[13px] font-semibold text-muted-foreground">{header}</div>}
              <button
                type="button"
                onClick={() => setEditing(t)}
                className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 rounded-[10px] px-2 py-2 text-left hover:bg-accent"
              >
                <span className="truncate font-medium">{entryName(t, t.payeeKey ? data.payees.get(t.payeeKey) : undefined)}</span>
                <span className={cn("text-right font-semibold tabular-nums", t.direction === "credit" && "text-money-in")}>
                  {t.direction === "credit" ? "+" : ""}
                  {rupees(t.amount)}
                </span>
                <span className="flex min-w-0 items-center gap-1.5 truncate text-[14px] text-muted-foreground">
                  {t.status === "done" && cat ? (
                    <>
                      <i className="inline-block size-2.5 shrink-0 rounded-full" style={{ background: categoryColor(cat.id, cat.type) }} aria-hidden="true" />
                      <span className="truncate">{cat.name}</span>
                    </>
                  ) : (
                    <span className="text-cloud-foreground">No category yet</span>
                  )}
                  {t.note && <span className="truncate">· “{t.note}”</span>}
                </span>
                <span className="text-right text-[13px] text-muted-foreground">{t.importId === null ? "by hand" : channelLabel(t)}</span>
              </button>
            </div>
          );
        })}
        {list.length > limit && (
          <button type="button" className={cn(linkClass, "m-2 text-[14px]")} onClick={() => setLimit(limit + 200)}>
            Show more ({list.length - limit})
          </button>
        )}
      </Panel>
      {filter === "uncategorized" && list.some((t) => t.status === "ask") && (
        <p className="m-0 text-[14px] text-muted-foreground">
          Payments to people are quicker to sort in{" "}
          <Link className={linkClass} to="/people">
            People
          </Link>
          , a person at a time.
        </p>
      )}

      <Sheet open={adding} onOpenChange={setAdding} title="Add an entry">
        <ManualForm entry={null} cats={data.cats} onDone={() => setAdding(false)} />
      </Sheet>
      <Sheet open={!!editing} onOpenChange={(o) => !o && setEditing(null)} title={editing?.importId === null ? "Edit entry" : "Entry"}>
        {editing &&
          (editing.importId === null ? (
            <ManualForm entry={editing} cats={data.cats} onDone={() => setEditing(null)} />
          ) : (
            <ImportedEdit t={editing} cats={data.cats} payee={editing.payeeKey ? data.payees.get(editing.payeeKey) : undefined} onDone={() => setEditing(null)} />
          ))}
      </Sheet>
    </Page>
  );
}
