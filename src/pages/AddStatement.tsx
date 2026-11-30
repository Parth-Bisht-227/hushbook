// Add statement: reading → (check the columns) → categorizing → done (or password / error).
// screens-v2 › Add statement.
import { useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import {
  Circle,
  CircleCheck,
  FileUp,
  FileX,
  HardDriveDownload,
  KeyRound,
  LoaderCircle,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Page } from "@/components/layout/Page";
import { Hush } from "@/components/hush/Hush";
import { Banner, IconHeading, Panel, ProgressBar } from "@/components/blocks";
import {
  OpenStatementButton,
  TrySampleButton,
} from "@/components/statement-picker";
import { Button } from "@/components/ui/button";
import { exportBackup } from "@/db/backup";
import { db } from "@/db/db";
import { useLiveQuery } from "dexie-react-hooks";
import {
  confirmColumns,
  resetImport,
  startImport,
  useImport,
  type ImportState,
} from "@/pipeline/importRun";
import { tableToTxns, type Field, type ManualLayout } from "@/ingest/table";
import { useHints } from "@/ai/hints";
import { ShopResultsDialog, WaitingShopsRow } from "@/components/shop-review";
import { longDate, plural } from "@/lib/format";
import { cn } from "@/lib/utils";

const narrow = "w-full max-w-[680px]";

function Steps({
  items,
}: {
  items: { text: string; state: "done" | "now" | "todo" }[];
}) {
  return (
    <ul className="m-0 mt-1 flex list-none flex-col gap-2.5 p-0">
      {items.map(({ text, state }) => {
        const Icon =
          state === "done"
            ? CircleCheck
            : state === "now"
              ? LoaderCircle
              : Circle;
        return (
          <li
            key={text}
            className={cn(
              "flex items-start gap-2.5",
              state === "now" && "font-semibold",
              state === "todo" && "text-muted-foreground",
            )}
          >
            <Icon
              aria-hidden="true"
              className={cn(
                "mt-[3px] size-[18px] shrink-0",
                state !== "todo" && "text-primary",
                state === "now" && "animate-spin",
              )}
            />
            <span>{text}</span>
          </li>
        );
      })}
    </ul>
  );
}

function Working({
  s,
}: {
  s: Extract<ImportState, { phase: "reading" | "categorizing" }>;
}) {
  const reading = s.phase === "reading";
  const rows = reading ? 0 : s.rows;
  const shops = reading ? undefined : s.shops;
  const summary = reading ? undefined : s.summary;
  const done = shops
    ? (summary?.auto ?? 0) +
      Math.round(((summary?.needsAi ?? 0) * shops.done) / Math.max(1, shops.total))
    : 0;
  const value = reading
    ? 20
    : shops
      ? 40 + Math.round((60 * shops.done) / Math.max(1, shops.total))
      : 40;
  return (
    <Panel className={cn(narrow, "flex flex-col gap-3")}>
      <div className="flex items-center gap-3">
        <Hush pose="think" size={64} className="shrink-0" />
        <div className="min-w-0">
          <h2 className="m-0 font-display text-xl leading-tight font-semibold [overflow-wrap:anywhere] md:text-[22px]">
            {reading
              ? `Reading ${s.fileName}`
              : `Categorizing ${plural(rows, "payment")}${shops?.where === "cloud" ? "" : " on this device"}`}
          </h2>
          {shops?.where !== "cloud" && (
            <p className="m-0 mt-1 text-sm text-muted-foreground">Nothing leaves this device.</p>
          )}
        </div>
      </div>
      <ProgressBar value={value} label="Import progress" />
      {shops && (
        <p className="m-0 text-sm text-muted-foreground tabular-nums">
          {done} of {rows} done
        </p>
      )}
      <Steps
        items={[
          {
            text: reading
              ? "Reading the statement"
              : `Read ${s.pages ? `${plural(s.pages, "page")}: ` : ""}${plural(rows, "payment")}${summary?.duplicates ? `, ${summary.duplicates} already in Hushbook` : ""}`,
            state: reading ? "now" : "done",
          },
          {
            text: summary
              ? `Categorized ${summary.auto} using rules and the shop list`
              : "Categorizing with rules and the shop list",
            state: reading ? "todo" : shops ? "done" : "now",
          },
          ...(shops
            ? [
                {
                  text:
                    shops.where === "device"
                      ? `Asking Gemini Nano about ${plural(shops.total, "shop")}, on this device`
                      : `Asking Gemini about ${plural(shops.total, "shop name")} you allowed`,
                  state: "now" as const,
                },
              ]
            : []),
          { text: "Grouping payments to people", state: "todo" },
        ]}
      />
      <p className="m-0 text-[13px] text-muted-foreground">
        {shops?.where === "cloud"
          ? "Only shop names are sent. You can keep using Hushbook."
          : "Nothing is sent while this runs. You can keep using Hushbook."}
      </p>
    </Panel>
  );
}

// ---------- Check the columns ----------
const FIELD_LABEL: [Field | "", string][] = [
  ["date", "Date"],
  ["narration", "Description"],
  ["debit", "Money out"],
  ["credit", "Money in"],
  ["amount", "Amount (in and out)"],
  ["type", "Dr / Cr"],
  ["balance", "Balance"],
  ["ref", "Ref no."],
  ["notes", "Notes"],
  ["valueDate", "Value date"],
  ["", "Don't use"],
];

function ColumnSelect({
  value,
  onChange,
  label,
}: {
  value: Field | "";
  onChange: (f: Field | "") => void;
  label: string;
}) {
  return (
    <select
      aria-label={`What the ${label} column holds`}
      value={value}
      onChange={(e) => onChange(e.target.value as Field | "")}
      className={cn(
        "h-9 w-full min-w-[104px] cursor-pointer rounded-[10px] border border-input bg-card px-1.5 text-[13px] font-medium",
        value === "" && "border-dashed text-muted-foreground",
      )}
    >
      {FIELD_LABEL.map(([f, l]) => (
        <option key={f || "none"} value={f}>
          {l}
        </option>
      ))}
    </select>
  );
}

function Columns({ s }: { s: Extract<ImportState, { phase: "columns" }> }) {
  const [layout, setLayout] = useState<ManualLayout>(s.layout);
  const rows = s.table.rows;
  const header = rows[layout.headerIndex] ?? [];
  const sample = useMemo(
    () =>
      rows
        .slice(layout.headerIndex + 1)
        .filter((r) => r.filter((v) => String(v ?? "").trim()).length >= 3)
        .slice(0, 3),
    [rows, layout.headerIndex],
  );
  const width = Math.max(header.length, ...sample.map((r) => r.length));
  const fieldAt = (j: number) =>
    (Object.entries(layout.columns).find(([, i]) => i === j)?.[0] ?? "") as Field | "";
  const label = (j: number) => String(header[j] ?? "").trim() || `Column ${j + 1}`;
  const assign = (j: number, f: Field | "") =>
    setLayout((prev) => {
      const columns = Object.fromEntries(
        Object.entries(prev.columns).filter(([k, i]) => i !== j && k !== f),
      ) as ManualLayout["columns"];
      if (f) columns[f] = j;
      return { ...prev, columns };
    });
  const result = useMemo(() => {
    const c = layout.columns;
    const money = c.debit !== undefined || c.credit !== undefined || c.amount !== undefined;
    if (c.date === undefined || c.narration === undefined || !money) return null;
    try {
      return tableToTxns(rows, layout);
    } catch {
      return null;
    }
  }, [rows, layout]);
  const n = result?.txns.length ?? 0;
  const cellText = (r: string[], j: number) => String(r[j] ?? "").trim() || "–";

  return (
    <Panel className="flex w-full max-w-[980px] flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="m-0 font-display text-xl leading-tight font-semibold md:text-[22px]">
          Check the columns
        </h2>
        <span className="text-sm text-muted-foreground">
          {s.file.name}
          {s.table.pages ? ` · ${plural(s.table.pages, "page")}` : ""}
        </span>
      </div>
      <p className="m-0 text-muted-foreground">
        {s.reason === "no-header"
          ? "Hushbook hasn't seen this layout before. Say what each column holds; Hushbook remembers it for your bank."
          : "The amounts didn't add up with the balance, so some columns may be mixed up. Change any that are wrong; Hushbook remembers it for your bank."}
      </p>
      {/* desktop: the table itself */}
      <div className="overflow-x-auto rounded-[10px] border border-border max-md:hidden">
        <table className="w-full table-fixed border-collapse text-sm">
          <thead>
            <tr>
              {Array.from({ length: width }, (_, j) => (
                <th
                  key={j}
                  className={cn(
                    "border-b border-border bg-background p-2.5 text-left align-top font-normal",
                    fieldAt(j) === "narration" && "w-[32%]",
                  )}
                >
                  <span
                    className="mb-1.5 block truncate font-mono text-muted-foreground"
                    title={label(j)}
                  >
                    {label(j)}
                  </span>
                  <ColumnSelect label={label(j)} value={fieldAt(j)} onChange={(f) => assign(j, f)} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sample.map((r, i) => (
              <tr key={i}>
                {Array.from({ length: width }, (_, j) => (
                  <td
                    key={j}
                    className={cn(
                      "truncate border-t border-border p-2.5 font-mono text-[13px]",
                      i === 0 && "border-t-0",
                      fieldAt(j) === "" && "text-muted-foreground",
                    )}
                    title={cellText(r, j)}
                  >
                    {cellText(r, j)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* phone: one row per column */}
      <div className="flex flex-col md:hidden">
        {Array.from({ length: width }, (_, j) => (
          <div
            key={j}
            className="flex items-center justify-between gap-3 border-t border-border py-2.5 first:border-t-0"
          >
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-mono text-sm text-muted-foreground">{label(j)}</span>
              <span className="truncate font-mono text-sm">
                {sample[0] ? cellText(sample[0], j) : "–"}
              </span>
            </div>
            <div className="w-[150px] shrink-0">
              <ColumnSelect label={label(j)} value={fieldAt(j)} onChange={(f) => assign(j, f)} />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm text-muted-foreground">
          {result && n
            ? `${plural(n, "row")} · ${longDate(result.txns[0].date)} to ${longDate(result.txns[n - 1].date)}`
            : "Pick a Date, a Description, and Money out and Money in (or one Amount) column."}
        </span>
        <div className="flex flex-wrap gap-2 max-md:w-full max-md:[&>*]:flex-1">
          <OpenStatementButton variant="outline">Open another file</OpenStatementButton>
          <Button disabled={!n} onClick={() => void confirmColumns(layout)}>
            Add {plural(n, "payment")}
          </Button>
        </div>
      </div>
    </Panel>
  );
}

function AiOutcome({ s }: { s: Extract<ImportState, { phase: "done" }> }) {
  const hints = useHints();
  const [seeResults, setSeeResults] = useState(false);
  const lines: ReactNode[] = [];
  if (s.shops.mode === "ran") {
    const { run } = s.shops;
    const who = run.source === "in_cloud" ? "Gemini" : "Gemini Nano";
    const where =
      run.source === "on_device" ? ", on this device" : "; the names are in your Privacy Receipt";
    const one = (n: number) => n === 1;
    if (!run.source)
      lines.push(
        `Gemini Nano didn't answer, so ${plural(run.failed, "shop")} still ${one(run.failed) ? "needs" : "need"} a category.`,
      );
    else
      lines.push(
        <>
          {run.categorized === 0 ? (
            <>
              {who} couldn't tell what {one(run.unsure) ? "this shop sells" : `these ${run.unsure} shops sell`} from{" "}
              {one(run.unsure) ? "its name" : "their names"}
              {where}, so {one(run.unsure) ? "it's" : "they're"} left for you.
            </>
          ) : (
            <>
              {who} categorized <b>{plural(run.categorized, "shop")}</b> by name
              {where}.
              {run.unsure > 0 &&
                ` ${run.unsure} it wasn't sure about ${one(run.unsure) ? "is" : "are"} left for you.`}
            </>
          )}{" "}
          <button
            type="button"
            className="cursor-pointer font-semibold underline underline-offset-4"
            onClick={() => setSeeResults(true)}
          >
            {run.categorized === 0 ? "See the names" : "See what it chose"}
          </button>
          {seeResults && (
            <ShopResultsDialog run={run} open onOpenChange={setSeeResults} />
          )}
        </>,
      );
  }
  if (hints.phase === "running")
    lines.push(
      <span className="inline-flex items-center gap-2">
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        Gemini Nano is suggesting answers for {plural(hints.cards, "person", "people")}, on
        this device…
      </span>,
    );
  if (hints.phase === "done" && hints.added > 0)
    lines.push(
      `Gemini Nano suggested answers for ${plural(hints.added, "person", "people")}. You still choose.`,
    );
  if (!lines.length) return null;
  return (
    <div className="flex items-start gap-2.5 rounded-[10px] bg-device-soft px-3 py-2.5 text-[15px] text-device-foreground">
      <Sparkles className="mt-0.5 size-[18px] shrink-0" aria-hidden="true" />
      <div className="flex flex-col gap-1">
        {lines.map((l, i) => (
          <p key={i} className="m-0">
            {l}
          </p>
        ))}
      </div>
    </div>
  );
}

function Done({ s }: { s: Extract<ImportState, { phase: "done" }> }) {
  const navigate = useNavigate();
  const { summary: r } = s;
  const records = useLiveQuery(async () => ({
    txns: await db.transactions.count(),
    imports: await db.imports.filter((i) => i.added > 0).count(),
  }));
  const go = (to: string) => {
    resetImport();
    navigate(to);
  };
  if (r.added === 0)
    return (
      <Panel className={cn(narrow, "flex flex-col gap-3")}>
        <IconHeading Icon={CircleCheck} tone="ok">
          Already in Hushbook
        </IconHeading>
        <p className="m-0">
          All {plural(r.rows, "payment")} in {r.fileName} were added before, so
          nothing changed.
        </p>
        <div className="flex flex-wrap gap-2 max-md:[&>button]:flex-1">
          <Button onClick={() => go("/overview")}>Go to Overview</Button>
          <OpenStatementButton variant="outline">Open another file</OpenStatementButton>
        </div>
      </Panel>
    );
  return (
    <>
      <Panel className={cn(narrow, "flex flex-col gap-3")}>
        <IconHeading Icon={CircleCheck} tone="ok">
          {plural(r.added, "payment")} added
        </IconHeading>
        <p className="m-0">
          {r.auto} got a category on their own.
          {r.questions > 0 && (
            <>
              {" "}
              <b>
                {plural(r.questions, "payment")} to{" "}
                {plural(r.questionPayees, "person", "people")}
              </b>{" "}
              {r.questions === 1 ? "needs" : "need"} one from you.
            </>
          )}
          {r.duplicates > 0 &&
            ` ${plural(r.duplicates, "payment")} ${r.duplicates === 1 ? "was" : "were"} already in Hushbook, so ${r.duplicates === 1 ? "it was" : "they were"} skipped.`}
        </p>
        <AiOutcome s={s} />
        {records && records.imports > 1 && (
          <p className="m-0 text-sm text-muted-foreground">
            Added to your records: {plural(records.txns, "payment")} from{" "}
            {plural(records.imports, "statement")} in all. Payments that overlap
            between statements are only counted once.
          </p>
        )}
        <div className="flex flex-wrap gap-2 max-md:[&>button]:flex-1">
          {r.questions > 0 && (
            <Button onClick={() => go("/people")}>Go to People</Button>
          )}
          <Button
            variant={r.questions > 0 ? "outline" : "default"}
            onClick={() => go("/overview")}
          >
            Go to Overview
          </Button>
        </div>
      </Panel>
      <WaitingShopsRow className={narrow} />
      <Banner
        Icon={HardDriveDownload}
        className={narrow}
        action={
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportBackup().then(() => toast("Backup exported"))}
          >
            Export backup
          </Button>
        }
      >
        <b>Your data lives only in this browser.</b> Export a backup so you
        don't lose it if the browser's site data is cleared.
      </Banner>
    </>
  );
}

function Password({ s }: { s: Extract<ImportState, { phase: "password" }> }) {
  const [value, setValue] = useState("");
  return (
    <Panel className={cn(narrow, "flex flex-col gap-3")}>
      <IconHeading Icon={KeyRound}>This PDF has a password</IconHeading>
      <p className="m-0 text-muted-foreground">
        Banks often lock statements with your customer ID or date of birth; the
        email from your bank says which. The password is used only to open the
        file here, and isn't saved.
      </p>
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (value) void startImport(s.file, value);
        }}
      >
        <label htmlFor="pdf-pw" className="text-sm font-semibold">
          Password for {s.file.name}
        </label>
        <input
          id="pdf-pw"
          type="password"
          autoComplete="off"
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-invalid={s.wrong}
          aria-describedby={s.wrong ? "pdf-pw-err" : undefined}
          className="h-10 w-full rounded-[10px] border border-input bg-card px-3 text-[15px] aria-invalid:border-destructive"
        />
        {s.wrong && (
          <p id="pdf-pw-err" className="m-0 text-sm text-destructive-text">
            That password didn't open it. Check it and try again.
          </p>
        )}
        <div className="flex flex-wrap gap-2 max-md:[&>button]:flex-1">
          <Button type="submit" disabled={!value}>
            Open PDF
          </Button>
          <Button type="button" variant="outline" onClick={resetImport}>
            Cancel
          </Button>
        </div>
      </form>
    </Panel>
  );
}

function Failed({ s }: { s: Extract<ImportState, { phase: "error" }> }) {
  const text =
    s.kind === "scanned"
      ? `${s.fileName} is a scanned image, so there's no text in it to read. Download the statement again from net banking as CSV or Excel, or as a PDF that isn't scanned.`
      : s.kind === "no-table"
        ? `Hushbook couldn't find the table of payments in ${s.fileName} (a row with Date, Description and Amount or Withdrawals / Deposits). Try the CSV or Excel version of your statement.`
        : `Something went wrong while reading ${s.fileName}. Try the CSV or Excel version of your statement.`;
  return (
    <Panel className={cn(narrow, "flex flex-col gap-3")}>
      <IconHeading Icon={FileX} tone="bad">
        {s.kind === "scanned"
          ? "Couldn't read this PDF"
          : "Couldn't read this statement"}
      </IconHeading>
      <p className="m-0">{text}</p>
      <div className="flex flex-wrap gap-2 max-md:[&>button]:flex-1">
        <OpenStatementButton>Open another file</OpenStatementButton>
        <TrySampleButton />
      </div>
      <p className="m-0 text-[13px] text-muted-foreground">
        Nothing was saved or sent.
      </p>
    </Panel>
  );
}

function Pick() {
  return (
    <section
      className={cn(
        narrow,
        "flex flex-col gap-3 rounded-2xl border-2 border-dashed border-input bg-card p-5 md:p-7",
      )}
    >
      <IconHeading Icon={FileUp}>Open your bank statement</IconHeading>
      <p className="m-0 text-muted-foreground">
        PDF, CSV or Excel, from your bank's app or net banking. It's read right
        here; payments you've already added are skipped.
      </p>
      <div className="flex flex-wrap gap-2 max-md:[&>button]:flex-1">
        <OpenStatementButton />
        <TrySampleButton />
      </div>
    </section>
  );
}

export default function AddStatementPage() {
  const s = useImport();
  return (
    <Page title="Add statement" chip="local">
      {s.phase === "idle" && <Pick />}
      {(s.phase === "reading" || s.phase === "categorizing") && (
        <Working s={s} />
      )}
      {s.phase === "columns" && <Columns s={s} />}
      {s.phase === "done" && <Done s={s} />}
      {s.phase === "password" && <Password s={s} />}
      {s.phase === "error" && <Failed s={s} />}
    </Page>
  );
}
