// Add statement: reading → categorizing → done (or password / error). screens-v2 › Add statement.
import { useState } from "react";
import { useNavigate } from "react-router";
import {
  Circle,
  CircleCheck,
  FileUp,
  FileX,
  HardDriveDownload,
  KeyRound,
  LoaderCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Page } from "@/components/layout/Page";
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
  resetImport,
  startImport,
  useImport,
  type ImportState,
} from "@/pipeline/importRun";
import { plural } from "@/lib/format";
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
  const rows = reading ? null : s.rows;
  const pages = reading ? null : s.pages;
  return (
    <Panel className={cn(narrow, "flex flex-col gap-3")}>
      <h2 className="m-0 font-display text-xl leading-tight font-semibold md:text-[22px]">
        {reading
          ? `Reading ${s.fileName}`
          : `Categorizing ${plural(rows!, "payment")} on this device`}
      </h2>
      <ProgressBar value={reading ? 30 : 75} label="Import progress" />
      <Steps
        items={[
          {
            text: reading
              ? "Reading the statement"
              : `Read ${pages ? `${plural(pages, "page")}: ` : ""}${plural(rows!, "payment")}`,
            state: reading ? "now" : "done",
          },
          {
            text: "Categorizing with rules and the shop list",
            state: reading ? "todo" : "now",
          },
          { text: "Grouping payments to people", state: "todo" },
        ]}
      />
      <p className="m-0 text-[13px] text-muted-foreground">
        Nothing is sent while this runs. You can keep using Hushbook.
      </p>
    </Panel>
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
          <OpenStatementButton>Open another file</OpenStatementButton>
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
      {s.phase === "done" && <Done s={s} />}
      {s.phase === "password" && <Password s={s} />}
      {s.phase === "error" && <Failed s={s} />}
    </Page>
  );
}
