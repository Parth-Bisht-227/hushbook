// Overview: the month in one sentence (Gemini Nano, on this device), four totals, who needs an
// answer, where the money went, what repeats every month, what was sent to Gemini, latest entries.
// screens-v2 › Overview. All numbers are computed by code (src/insights/month.ts).
import { Fragment, useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { resetIfFinished } from "@/pipeline/importRun";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  Cpu,
  FileUp,
  MessageCircleQuestion,
} from "lucide-react";
import { Page } from "@/components/layout/Page";
import { EmptyState, linkClass, Panel, PanelTitle } from "@/components/blocks";
import { OpenStatementButton, TrySampleButton } from "@/components/statement-picker";
import { WaitingShopsRow } from "@/components/shop-review";
import { Button } from "@/components/ui/button";
import { db, type Txn } from "@/db/db";
import { categoryColor } from "@/categorize/colors";
import {
  addMonths,
  monthLabel,
  monthOf,
  monthStats,
  monthWord,
  ordinal,
  recurring,
  sentenceFacts,
  type MonthStats,
  type Slice,
} from "@/insights/month";
import { useMonthSentence } from "@/ai/summary";
import { Hush } from "@/components/hush/Hush";
import { channelLabel, entryName } from "@/lib/entry";
import { plural, rupees, shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const whole = (n: number) => rupees(Math.round(n));
const thisMonth = () => new Date().toISOString().slice(0, 7);

function useOverviewData() {
  return useLiveQuery(async () => ({
    txns: await db.transactions.toArray(),
    categories: await db.categories.toArray(),
    payees: await db.payees.toArray(),
    receipts: await db.receipts.where("time").aboveOrEqual(`${thisMonth()}-01`).toArray(),
  }));
}

/** Bold every ₹ amount and % in a sentence. */
function Emphasis({ text }: { text: string }) {
  const parts = text.split(/(₹[\d,]+(?:\.\d+)?|\d+%)/g);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 ? (
          <b key={i} className="font-bold text-foreground tabular-nums">
            {p}
          </b>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}

function Lead({ stats, ongoing }: { stats: MonthStats; ongoing: boolean }) {
  const facts = useMemo(() => sentenceFacts(stats, ongoing, whole), [stats, ongoing]);
  const sentence = useMonthSentence(facts);
  if (!sentence) return null;
  // Hush celebrates only a finished month that ended with money left over (never a loss)
  const win = !ongoing && stats.totals.left > 0;
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="m-0 max-w-[34ch] font-display text-[21px] leading-[1.35] font-medium text-pretty md:text-[27px]">
          <Emphasis text={sentence.text} />
        </p>
        {sentence.byNano && (
          <span className="inline-flex items-center gap-1.5 text-[13px] text-device-foreground">
            <Cpu className="size-3.5" aria-hidden="true" />
            Written by Gemini Nano on this device
          </span>
        )}
      </div>
      {win && <Hush pose="happy" rain size={80} className="shrink-0" />}
    </div>
  );
}

function Totals({ t }: { t: MonthStats["totals"] }) {
  const cells: { label: string; value: string; className?: string }[] = [
    { label: "Money in", value: `+${whole(t.in)}`, className: "text-money-in" },
    { label: "Money out", value: whole(t.out) },
    { label: "Into savings", value: whole(t.saved), className: "text-money-saved" },
    // more went out than came in: say where it came from instead of a negative "left over"
    t.left < 0 ? { label: "From your balance", value: whole(-t.left) } : { label: "Left over", value: whole(t.left) },
  ];
  // sized by the room the page actually has (sidebar included), not the window: 4 across only when they fit
  return (
    <div className="@container">
      <div className="grid grid-cols-2 rounded-[14px] border border-border bg-card @min-[640px]:grid-cols-4">
        {cells.map((c, i) => (
          <div
            key={c.label}
            className={cn(
              "flex min-w-0 flex-col gap-0.5 px-3.5 py-3 @min-[640px]:px-5 @min-[640px]:py-3.5",
              i > 0 && "@min-[640px]:border-l @min-[640px]:border-border",
              i % 2 === 1 && "@max-[640px]:border-l @max-[640px]:border-border",
              i >= 2 && "@max-[640px]:border-t @max-[640px]:border-border",
              i === 3 && "rounded-br-[13px] bg-device-soft text-device-foreground @min-[640px]:rounded-r-[13px]",
            )}
          >
            <span className={cn("text-sm", i === 3 ? "text-device-foreground" : "text-muted-foreground")}>
              {c.label}
            </span>
            <b
              className={cn(
                "truncate font-display text-[clamp(17px,5.5cqi,21px)] leading-tight font-semibold tabular-nums @min-[640px]:text-[clamp(21px,3.6cqi,26px)]",
                c.className,
              )}
              title={c.value}
            >
              {c.value}
            </b>
          </div>
        ))}
      </div>
    </div>
  );
}

function PeopleTodo({ stats }: { stats: MonthStats }) {
  if (!stats.uncategorized.people) return null;
  return (
    <div className="flex flex-wrap items-center gap-3.5 rounded-[14px] border border-border bg-card px-4 py-3.5">
      <span className="grid size-[38px] shrink-0 place-items-center rounded-full bg-device-soft text-device-foreground">
        <MessageCircleQuestion className="size-[18px]" aria-hidden="true" />
      </span>
      <p className="m-0 min-w-0 flex-1">
        <b>
          Payments to {plural(stats.uncategorized.people, "person", "people")}{" "}
          {stats.uncategorized.people === 1 ? "needs" : "need"} a category.
        </b>{" "}
        {stats.uncategorized.amount > 0 && (
          <span className="text-muted-foreground">
            {whole(stats.uncategorized.amount)} of {monthWord(stats.month)} has none yet.
          </span>
        )}
      </p>
      <Button asChild className="max-md:w-full">
        <Link to="/people">Choose categories</Link>
      </Button>
    </div>
  );
}

function Bar({ s, max }: { s: Slice; max: number }) {
  const none = s.id === null;
  const pct = `${Math.max(2, (s.amount / max) * 100).toFixed(1)}%`;
  return (
    <div className="grid max-h-[46px] flex-[1_0_auto] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-[5px] text-[15px] [grid-template-areas:'n_v'_'t_t'] md:grid-cols-[172px_minmax(0,1fr)_78px] md:gap-3 md:py-1.5 md:[grid-template-areas:'n_t_v']">
      <span className={cn("flex min-w-0 items-center gap-2 truncate [grid-area:n]", none && "text-muted-foreground")}>
        <i
          aria-hidden="true"
          className={cn("inline-block size-2.5 shrink-0 rounded-full", none && "border-2 border-muted-foreground")}
          style={none ? undefined : { background: s.color }}
        />
        <span className="truncate">{s.name}</span>
      </span>
      <span className="h-2.5 overflow-hidden rounded-md bg-chart-track [grid-area:t] md:h-3">
        <i
          className="block h-full rounded-md"
          style={{
            width: pct,
            background: none
              ? "repeating-linear-gradient(135deg, var(--chart-other) 0 2px, transparent 2px 6px)"
              : s.color,
          }}
        />
      </span>
      <span className="text-right font-semibold tabular-nums [grid-area:v]">{whole(s.amount)}</span>
    </div>
  );
}

function WhereItWent({ stats }: { stats: MonthStats }) {
  const max = Math.max(1, ...stats.where.map((s) => s.amount));
  return (
    <Panel className="flex flex-1 flex-col">
      <PanelTitle>Where it went</PanelTitle>
      {stats.where.length ? (
        stats.where.map((s) => <Bar key={s.id ?? "none"} s={s} max={max} />)
      ) : (
        <p className="m-0 text-muted-foreground">No spending in {monthWord(stats.month)}.</p>
      )}
      <div className="mt-auto flex justify-between border-t border-border pt-3.5 font-semibold">
        <span>Total spent</span>
        <span className="tabular-nums">{whole(stats.totals.out)}</span>
      </div>
    </Panel>
  );
}

function EveryMonth({ items }: { items: ReturnType<typeof recurring> }) {
  return (
    <Panel>
      <PanelTitle>Every month</PanelTitle>
      {items.length ? (
        items.slice(0, 5).map((r, i) => (
          <div
            key={r.payeeKey}
            className={cn("flex items-center justify-between gap-3 py-2", i > 0 ? "border-t border-border" : "pt-0")}
          >
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-medium">{r.name}</span>
              <span className="text-sm text-muted-foreground">
                around the {ordinal(r.day)}
                {r.savings && " · savings"}
              </span>
            </span>
            <span className={cn("font-semibold tabular-nums", r.savings && "text-money-saved")}>{whole(r.amount)}</span>
          </div>
        ))
      ) : (
        <p className="m-0 text-muted-foreground">
          Payments that repeat each month show up here once there are two months of them.
        </p>
      )}
    </Panel>
  );
}

function SentToGemini({ receipts }: { receipts: { feature: string; inferenceSource: string; items?: string[] }[] }) {
  const cloud = receipts.filter((r) => r.inferenceSource === "in_cloud");
  const shops = cloud.filter((r) => r.feature === "categorize").reduce((n, r) => n + (r.items?.length ?? 0), 0);
  const questions = cloud.filter((r) => r.feature === "ask").length;
  const parts = [shops ? plural(shops, "shop name") : null, questions ? `${plural(questions, "question")} and the totals they needed` : null].filter(Boolean);
  return (
    <Panel>
      <div className="mb-2 flex items-center gap-2 text-cloud-foreground">
        <CloudUpload className="size-[22px]" aria-hidden="true" />
        <h2 className="m-0 font-display text-[19px] leading-snug font-semibold text-foreground">Sent to Gemini this month</h2>
      </div>
      <p className="m-0 mb-2">
        {parts.length
          ? `${parts.join(", ")}, each approved by you. No people and no single payments.`
          : "Nothing yet. Shop names and Ask questions go to Gemini only after you approve them; people never do."}
      </p>
      <Link to="/privacy" className={linkClass}>
        See the receipt
      </Link>
    </Panel>
  );
}

function LatestEntries({ stats, names }: { stats: MonthStats; names: (t: Txn) => string }) {
  const cats = useLiveQuery(() => db.categories.toArray());
  const byId = new Map((cats ?? []).map((c) => [c.id, c]));
  return (
    <Panel>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <h2 className="m-0 font-display text-[19px] leading-snug font-semibold">Latest entries</h2>
        <Link to="/entries" className={cn(linkClass, "text-sm")}>
          See all {stats.count}
        </Link>
      </div>
      {stats.latest.map((t, i) => {
        const cat = t.categoryId ? byId.get(t.categoryId) : undefined;
        return (
          <div
            key={t.id}
            className={cn(
              "-mx-2 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 rounded-lg px-2 py-2.5 text-[15px] [grid-template-areas:'n_a'_'c_d'] md:grid-cols-[64px_minmax(0,1.3fr)_minmax(0,1.1fr)_52px_96px] md:items-center md:gap-3 md:[grid-template-areas:'d_n_c_h_a']",
              i > 0 && "border-t border-border",
            )}
          >
            <span className="text-muted-foreground tabular-nums [grid-area:d] max-md:text-right max-md:text-sm">{shortDate(t.date)}</span>
            <span className="truncate font-medium [grid-area:n]">{names(t)}</span>
            <span className="flex min-w-0 items-center gap-2 truncate text-muted-foreground [grid-area:c] max-md:text-sm">
              {t.status === "done" && cat ? (
                <>
                  <i className="inline-block size-2.5 shrink-0 rounded-full" style={{ background: categoryColor(cat.id, cat.type) }} aria-hidden="true" />
                  <span className="truncate">{cat.name}</span>
                </>
              ) : t.status === "ask" ? (
                <Link to="/people" className={linkClass}>
                  Add category
                </Link>
              ) : (
                <span>No category yet</span>
              )}
            </span>
            <span className="text-muted-foreground [grid-area:h] max-md:hidden">{channelLabel(t)}</span>
            <span className={cn("text-right font-semibold tabular-nums [grid-area:a]", t.direction === "credit" && "text-money-in")}>
              {t.direction === "credit" ? "+" : ""}
              {rupees(t.amount)}
            </span>
          </div>
        );
      })}
    </Panel>
  );
}

export default function OverviewPage() {
  const data = useOverviewData();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const months = useMemo(
    () => [...new Set((data?.txns ?? []).map((t) => monthOf(t.date)))].sort(),
    [data?.txns],
  );
  const latest = months[months.length - 1];
  const last = latest && thisMonth() > latest ? thisMonth() : latest;
  const month = params.get("m") && months.length ? params.get("m")! : latest;
  const go = (m: string) => setParams(m === latest ? {} : { m }, { replace: true });
  const stats = useMemo(
    () => (data && month ? monthStats(data.txns, data.categories, month) : null),
    [data, month],
  );
  const repeats = useMemo(
    () => (data ? recurring(data.txns, data.payees, data.categories) : []),
    [data],
  );
  const payees = useMemo(() => new Map((data?.payees ?? []).map((p) => [p.key, p])), [data?.payees]);

  if (!data) return <Page title="Overview" />;
  if (!months.length)
    return (
      <Page title="Overview">
        <EmptyState
          hush="idle"
          title="Nothing here yet"
          actions={
            <>
              <OpenStatementButton />
              <TrySampleButton />
            </>
          }
        >
          Open a bank statement to see where your money went. It's read on this device; it's never sent to a server.
        </EmptyState>
      </Page>
    );

  const nav = {
    // "November 2026" where there's room, "Nov 2026" beside the arrows and chip in a narrow page
    title: (
      <>
        <span className="@max-[520px]/page:hidden">{monthLabel(month!)}</span>
        <span className="@min-[520px]/page:hidden">{monthLabel(month!).replace(/^(\w{3})\w*/, "$1")}</span>
      </>
    ),
    titleBefore: (
      <Button
        variant="ghost"
        size="icon"
        aria-label="Previous month"
        disabled={month! <= months[0]}
        onClick={() => go(addMonths(month!, -1))}
      >
        <ChevronLeft />
      </Button>
    ),
    titleAfter: (
      <Button
        variant="ghost"
        size="icon"
        aria-label="Next month"
        disabled={month! >= last!}
        onClick={() => go(addMonths(month!, 1))}
      >
        <ChevronRight />
      </Button>
    ),
    // phones have no sidebar button: the next statement starts here
    actions: (
      <Button
        variant="outline"
        size="icon"
        className="md:hidden"
        aria-label="Add statement"
        title="Add statement"
        onClick={() => {
          resetIfFinished();
          navigate("/add");
        }}
      >
        <FileUp />
      </Button>
    ),
  };

  if (!stats || stats.count === 0)
    return (
      <Page {...nav}>
        <EmptyState
          Icon={FileUp}
          title={`Nothing for ${monthWord(month!)} yet`}
          actions={
            <>
              <OpenStatementButton />
              <Button variant="outline" onClick={() => go(latest!)}>
                <ChevronLeft />
                Back to {monthWord(latest!)}
              </Button>
            </>
          }
        >
          Add {monthWord(month!)}'s statement when your bank has it. Hushbook opens it on this device; it's never sent to a server.
        </EmptyState>
      </Page>
    );

  return (
    <Page {...nav}>
      <Lead stats={stats} ongoing={month === thisMonth()} />
      <Totals t={stats.totals} />
      <PeopleTodo stats={stats} />
      <WaitingShopsRow />
      <div className="grid grid-cols-1 gap-4 md:gap-[22px] lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4 md:gap-[22px]">
          <WhereItWent stats={stats} />
        </div>
        <div className="flex min-w-0 flex-col gap-4 md:gap-[22px]">
          <EveryMonth items={repeats} />
          <SentToGemini receipts={data.receipts} />
        </div>
      </div>
      <LatestEntries stats={stats} names={(t) => entryName(t, t.payeeKey ? payees.get(t.payeeKey) : undefined)} />
    </Page>
  );
}
