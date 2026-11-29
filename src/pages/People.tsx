// People: payments to people, one person at a time (or as a list). screens-v2 › People.
// Everything here stays on the device: names and UPI IDs are only used to ask the user.
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useLiveQuery } from "dexie-react-hooks";
import {
  CheckCheck,
  FileUp,
  Heart,
  House,
  Lightbulb,
  Lock,
  Repeat,
  Tag,
  Undo2,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Page } from "@/components/layout/Page";
import {
  Avatar,
  EmptyState,
  IconHeading,
  linkClass,
  Panel,
  PanelTitle,
} from "@/components/blocks";
import { Button } from "@/components/ui/button";
import { db } from "@/db/db";
import type { Category } from "@/categorize/categories";
import { categoryColor } from "@/categorize/colors";
import {
  addCategory,
  answeredPeople,
  answerPayee,
  answerTxn,
  questionCards,
  skipPayee,
  undoRule,
  type AnsweredRow,
  type QuestionCard,
} from "@/pipeline/pipeline";
import type { Direction } from "@/core/types";
import { plural, rupees, shortDate, titleCase } from "@/lib/format";
import { cn } from "@/lib/utils";

type Option = { id: string; label: string; sub?: string; Icon: LucideIcon };

const PAID_OUT: Option[] = [
  { id: "friends", label: "Friends", sub: "splitting, lending", Icon: Users },
  { id: "family", label: "Family", Icon: Heart },
  { id: "rent", label: "Rent", Icon: House },
  {
    id: "household-help",
    label: "A service",
    sub: "maid, tutor, repairs",
    Icon: Wrench,
  },
  {
    id: "self",
    label: "Self transfer",
    sub: "to my other account",
    Icon: Repeat,
  },
];
const PAID_IN: Option[] = [
  { id: "from-family", label: "From family", Icon: Heart },
  { id: "friends", label: "Friends", sub: "paying me back", Icon: Users },
  {
    id: "salary",
    label: "Salary or work",
    sub: "pay, freelance",
    Icon: Wallet,
  },
  {
    id: "self",
    label: "Self transfer",
    sub: "from my other account",
    Icon: Repeat,
  },
];
const LOOKS_LIKE: Record<string, string> = {
  friends: "money with friends",
  family: "money to family",
  "from-family": "money from family",
  rent: "rent",
  "household-help": "paying for a service",
  self: "a transfer between your own accounts",
};

const nameOf = (c: QuestionCard) =>
  c.payee?.alias ?? titleCase(c.payee?.displayName ?? "Someone");
const firstName = (c: QuestionCard) => nameOf(c).split(" ")[0];

function useCategories() {
  return useLiveQuery(() => db.categories.toArray()) ?? [];
}

function optionsFor(card: QuestionCard, cats: Category[]): Option[] {
  const base = card.direction === "debit" ? PAID_OUT : PAID_IN;
  const hint = card.hint ? cats.find((c) => c.id === card.hint) : undefined;
  if (!hint || base.some((o) => o.id === hint.id)) return base;
  return [
    { id: hint.id, label: hint.name, sub: "suggested", Icon: Lightbulb },
    ...base,
  ];
}

function hintSentence(card: QuestionCard, cats: Category[]): string | null {
  const notes = card.notes.slice(0, 2).map((n) => `“${n}”`);
  const hintName = card.hint
    ? (LOOKS_LIKE[card.hint] ??
      cats.find((c) => c.id === card.hint)?.name.toLowerCase())
    : null;
  const parts = [];
  if (notes.length)
    parts.push(
      `The UPI ${notes.length > 1 ? "notes say" : "note says"} ${notes.join(" and ")}.`,
    );
  if (hintName)
    parts.push(
      card.hintBy === "nano"
        ? `Gemini Nano thinks this looks like ${hintName}.`
        : `Looks like ${hintName}.`,
    );
  return parts.length ? parts.join(" ") : null;
}

function factSentence(card: QuestionCard) {
  const name = nameOf(card);
  const times = card.count === 1 ? "once" : `${card.count} times`;
  const range =
    card.count === 1
      ? `on ${shortDate(card.lastDate)}`
      : `from ${shortDate(card.firstDate)} to ${shortDate(card.lastDate)}`;
  const total = <b className="tabular-nums">{rupees(card.total)}</b>;
  return card.direction === "debit" ? (
    <>
      You paid {name} <b>{times}</b>, {total}
      {card.count > 1 && " in all"}, {range}.
    </>
  ) : (
    <>
      {name} paid you <b>{times}</b>, {total}
      {card.count > 1 && " in all"}, {range}.
    </>
  );
}

/** Category dropdown with "New category…" at the end (made on the spot, typed by the payment's direction). */
function CategorySelect({
  cats,
  onPick,
  direction,
  placeholder = "Choose a category",
  className,
}: {
  cats: Category[];
  onPick: (id: string) => void;
  direction: Direction;
  placeholder?: string;
  className?: string;
}) {
  const [making, setMaking] = useState(false);
  const [name, setName] = useState("");
  const groups = ["expense", "income", "transfer", "savings"] as const;
  const field =
    "h-10 rounded-[10px] border border-input bg-card px-3 text-[15px] text-foreground";

  if (making)
    return (
      <form
        className={cn("flex min-w-0 gap-2", className)}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          onPick(
            await addCategory(
              db,
              name,
              direction === "credit" ? "income" : "expense",
            ),
          );
        }}
      >
        <input
          autoFocus
          aria-label="New category name"
          placeholder={
            direction === "credit" ? "e.g. Diwali bonus" : "e.g. Wedding gifts"
          }
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Escape") return;
            e.preventDefault();
            setMaking(false);
            setName("");
          }}
          className={cn(field, "min-w-0 flex-1")}
        />
        <Button
          type="submit"
          size="sm"
          className="h-10"
          disabled={!name.trim()}
        >
          Add
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-10"
          onClick={() => {
            setMaking(false);
            setName("");
          }}
        >
          Cancel
        </Button>
      </form>
    );

  return (
    <select
      aria-label={placeholder}
      value=""
      onChange={(e) => {
        if (e.target.value === "__new") setMaking(true);
        else if (e.target.value) onPick(e.target.value);
      }}
      className={cn(field, className)}
    >
      <option value="" disabled>
        {placeholder}
      </option>
      {groups.map((g) => (
        <optgroup key={g} label={g[0].toUpperCase() + g.slice(1)}>
          {cats
            .filter((c) => c.type === g)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </optgroup>
      ))}
      <option value="__new">+ New category…</option>
    </select>
  );
}

function QuestionCardView({
  card,
  cats,
  onAnswer,
  onSkip,
}: {
  card: QuestionCard;
  cats: Category[];
  onAnswer: (id: string) => void;
  onSkip: () => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const [picking, setPicking] = useState(false);
  const [oneByOne, setOneByOne] = useState(false);
  const options = optionsFor(card, cats);
  const hint = hintSentence(card, cats);
  const rows = showAll ? card.all : card.latest;

  useEffect(() => {
    setShowAll(false);
    setPicking(false);
    setOneByOne(false);
  }, [card.payeeKey, card.direction]);

  return (
    <Panel className="@container flex max-w-[680px] flex-col gap-3 md:gap-3.5 md:px-6 md:py-[22px]">
      <div className="flex items-center gap-3">
        <Avatar name={nameOf(card)} />
        <div className="flex min-w-0 flex-col">
          <b className="font-display text-[19px] leading-tight font-semibold">
            {nameOf(card)}
          </b>
          {card.payee?.vpa && (
            <span className="truncate font-mono text-[13px] text-muted-foreground">
              {card.payee.vpa}
            </span>
          )}
        </div>
      </div>
      <p className="m-0 text-[17px]">{factSentence(card)}</p>

      <div className="flex flex-col border-t border-border">
        <div className="grid grid-cols-[54px_70px_minmax(0,1fr)] gap-3 border-b border-border py-1.5 text-[13px] font-semibold text-muted-foreground md:grid-cols-[64px_84px_minmax(0,1fr)]">
          <span>Date</span>
          <span>Amount</span>
          <span>UPI note</span>
        </div>
        {rows.map((t) => (
          <div
            key={t.id}
            className={cn(
              "grid grid-cols-[54px_70px_minmax(0,1fr)] items-center gap-3 border-b border-border py-2 text-sm md:grid-cols-[64px_84px_minmax(0,1fr)] md:text-[15px]",
              oneByOne && "@[480px]:grid-cols-[64px_84px_minmax(0,1fr)_200px]",
            )}
          >
            <span className="text-muted-foreground tabular-nums">
              {shortDate(t.date)}
            </span>
            <span className="font-semibold tabular-nums">
              {rupees(t.amount)}
            </span>
            <span className="truncate text-muted-foreground">
              {t.note ? `“${t.note}”` : "No note"}
            </span>
            {oneByOne && (
              <CategorySelect
                cats={cats}
                direction={card.direction}
                placeholder="Just this one…"
                onPick={(id) =>
                  void answerTxn(db, t.id!, id).then(() =>
                    toast(
                      `${shortDate(t.date)} · ${rupees(t.amount)}: ${cats.find((c) => c.id === id)?.name ?? "saved"}`,
                    ),
                  )
                }
                className="col-span-3 h-9 text-sm @[480px]:col-span-1"
              />
            )}
          </div>
        ))}
        <div className="flex flex-wrap gap-x-5 gap-y-1 pt-2">
          {card.count > 3 && (
            <button
              type="button"
              className={cn(linkClass, "w-fit text-[13px]")}
              onClick={() => setShowAll(!showAll)}
            >
              {showAll ? "Show fewer" : `Show all ${card.count}`}
            </button>
          )}
          {card.count > 1 && (
            <button
              type="button"
              className={cn(linkClass, "w-fit text-[13px]")}
              onClick={() => {
                setOneByOne(!oneByOne);
                setShowAll(true);
              }}
            >
              {oneByOne
                ? "Done with single payments"
                : "One of these was different? (a gift, a bonus…)"}
            </button>
          )}
        </div>
      </div>

      {hint && (
        <p className="m-0 flex items-start gap-2 rounded-[10px] bg-muted px-3 py-2.5 text-[15px]">
          <Lightbulb
            aria-hidden="true"
            className="mt-[3px] size-4 shrink-0 text-muted-foreground"
          />
          <span>{hint}</span>
        </p>
      )}

      <h2 className="m-0 mt-1.5 font-display text-[21px] leading-tight font-semibold md:text-2xl">
        What {card.count === 1 ? "was this payment" : "were these payments"}{" "}
        for?
      </h2>
      <div className="grid grid-cols-2 gap-2.5 @[540px]:grid-cols-3">
        {options.map((o) => {
          const suggested = o.id === card.hint;
          return (
            <button
              key={o.id}
              type="button"
              onClick={() => onAnswer(o.id)}
              className={cn(
                "flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2 text-left text-[15px] leading-tight font-semibold transition-colors hover:border-primary",
                suggested &&
                  "border-primary bg-device-soft text-device-foreground",
              )}
            >
              <o.Icon
                aria-hidden="true"
                className={cn(
                  "size-[18px] shrink-0",
                  suggested
                    ? "text-device-foreground"
                    : "text-muted-foreground",
                )}
              />
              <span className="flex min-w-0 flex-col gap-px">
                <span>{o.label}</span>
                {(o.sub || suggested) && (
                  <small
                    className={cn(
                      "text-[13px] leading-tight font-normal",
                      suggested
                        ? "text-device-foreground"
                        : "text-muted-foreground",
                    )}
                  >
                    {suggested
                      ? `${card.hintBy === "nano" ? "Gemini Nano's guess" : "suggested"}${o.sub && o.sub !== "suggested" ? ` · ${o.sub}` : ""}`
                      : o.sub}
                  </small>
                )}
              </span>
            </button>
          );
        })}
        {picking ? (
          <CategorySelect
            cats={cats}
            onPick={onAnswer}
            direction={card.direction}
            className="col-span-2 h-12 @[540px]:col-span-1"
          />
        ) : (
          <button
            type="button"
            onClick={() => setPicking(true)}
            className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2 text-left text-[15px] leading-tight font-semibold transition-colors hover:border-primary"
          >
            <Tag
              aria-hidden="true"
              className="size-[18px] shrink-0 text-muted-foreground"
            />
            <span className="flex min-w-0 flex-col gap-px">
              <span>Something else</span>
              <small className="text-[13px] leading-tight font-normal text-muted-foreground">
                choose a category
              </small>
            </span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3.5 text-[15px]">
        <span className="text-muted-foreground">
          Your choice applies to{" "}
          {card.count === 1
            ? "this payment"
            : `${oneByOne ? "the other" : "all"} ${card.count} payments`}{" "}
          {card.direction === "debit" ? "to" : "from"} {firstName(card)}, and
          future ones too.
        </span>
        <Button variant="outline" size="sm" onClick={onSkip}>
          Skip for now
        </Button>
      </div>
    </Panel>
  );
}

function ListView({
  cards,
  cats,
  onAnswer,
}: {
  cards: QuestionCard[];
  cats: Category[];
  onAnswer: (c: QuestionCard, id: string) => void;
}) {
  return (
    <Panel className="@container max-w-[860px] px-3.5 py-1 md:px-5 md:py-2">
      {cards.map((c) => (
        <div
          key={`${c.payeeKey}|${c.direction}`}
          className="flex flex-col gap-2.5 border-t border-border py-3 first:border-t-0 @[600px]:flex-row @[600px]:items-center @[600px]:gap-3"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Avatar name={nameOf(c)} small />
            <div className="flex min-w-0 flex-col">
              <b className="truncate font-semibold">{nameOf(c)}</b>
              <span className="truncate text-[13px] text-muted-foreground tabular-nums">
                {plural(
                  c.count,
                  c.direction === "debit" ? "payment" : "payment in",
                  c.direction === "debit" ? "payments" : "payments in",
                )}{" "}
                · {rupees(c.total)}
                {c.notes[0] && ` · “${c.notes[0]}”`}
              </span>
            </div>
          </div>
          <div className="flex gap-2 @[600px]:shrink-0">
            <CategorySelect
              key={`${c.payeeKey}|${c.direction}`}
              cats={cats}
              direction={c.direction}
              onPick={(id) => onAnswer(c, id)}
              placeholder={
                c.hint
                  ? `Suggested: ${cats.find((x) => x.id === c.hint)?.name ?? c.hint}`
                  : "Choose a category"
              }
              className="min-w-0 flex-1 @[600px]:w-60 @[600px]:flex-none"
            />
            {c.hint && (
              <Button
                size="sm"
                variant="outline"
                className="h-10 shrink-0"
                onClick={() => onAnswer(c, c.hint!)}
              >
                Use suggestion
              </Button>
            )}
          </div>
        </div>
      ))}
    </Panel>
  );
}

function AnsweredPanel({
  answered,
  catById,
  onChange,
}: {
  answered: AnsweredRow[];
  catById: Map<string, Category>;
  onChange: (row: AnsweredRow) => void;
}) {
  if (!answered.length) return null;
  return (
    <Panel>
      <PanelTitle>Answered</PanelTitle>
      <div className="max-h-[360px] overflow-y-auto">
        {answered.map((row) => {
          const { rule, payee, count, total } = row;
          const cat = catById.get(rule.categoryId);
          return (
            <div
              key={rule.id}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1 border-t border-border py-2.5 first:border-t-0 first:pt-0"
            >
              <Avatar name={payee?.alias ?? payee?.displayName ?? "?"} small />
              <div className="flex min-w-0 flex-col">
                <b className="truncate font-semibold">
                  {payee?.alias ??
                    titleCase(payee?.displayName ?? rule.payeeKey)}
                </b>
                <span className="text-[13px] text-muted-foreground tabular-nums">
                  {plural(
                    count,
                    rule.direction === "credit" ? "payment in" : "payment",
                    rule.direction === "credit" ? "payments in" : "payments",
                  )}{" "}
                  · {rupees(total)}
                </span>
              </div>
              <button
                type="button"
                className={cn(linkClass, "text-[13px]")}
                onClick={() => onChange(row)}
                aria-label={`Change the answer for ${payee?.displayName ?? "this person"}`}
              >
                Change
              </button>
              <span className="col-start-2 col-end-4 inline-flex items-center gap-[7px] text-sm whitespace-nowrap text-muted-foreground">
                <i
                  className="inline-block size-2.5 rounded-full"
                  style={{
                    background: categoryColor(rule.categoryId, cat?.type),
                  }}
                />
                {cat?.name ?? rule.categoryId}
              </span>
            </div>
          );
        })}
      </div>
      <Button
        variant="outline"
        size="sm"
        className="mt-3"
        onClick={() => onChange(answered[0])}
      >
        <Undo2 aria-hidden="true" />
        Undo last answer
      </Button>
    </Panel>
  );
}

const TITLE = (
  <>
    <span className="md:hidden">People</span>
    <span className="max-md:hidden">Payments to people</span>
  </>
);

export default function PeoplePage() {
  const navigate = useNavigate();
  const cats = useCategories();
  const cards = useLiveQuery(() => questionCards(db));
  const answered = useLiveQuery(() => answeredPeople(db)) ?? [];
  const [view, setView] = useState<"one" | "list">("one");

  const total = (cards?.length ?? 0) + answered.length;
  const catById = useMemo(() => new Map(cats.map((c) => [c.id, c])), [cats]);

  // "Change" / "Undo": the answer is removed and that person's card comes back first.
  const [focus, setFocus] = useState<string | null>(null);
  async function change(row: AnsweredRow) {
    await undoRule(db, row.rule.id!);
    setFocus(`${row.rule.payeeKey}|${row.rule.direction ?? ""}`);
    setView("one");
    toast("Answer removed. Pick a new one.");
  }

  async function answer(card: QuestionCard, categoryId: string) {
    const n = await answerPayee(db, card.payeeKey, categoryId, {
      direction: card.direction,
    });
    toast(
      `${nameOf(card)}: ${catById.get(categoryId)?.name ?? categoryId} · ${plural(n, "payment")}`,
    );
  }

  const header = (
    <div
      role="tablist"
      aria-label="View"
      className="inline-flex w-fit gap-0.5 rounded-[11px] bg-muted p-[3px]"
    >
      {(
        [
          ["one", "One at a time"],
          ["list", `List${cards?.length ? ` (${cards.length})` : ""}`],
        ] as const
      ).map(([v, label]) => (
        <button
          key={v}
          type="button"
          role="tab"
          aria-selected={view === v}
          onClick={() => setView(v)}
          className={cn(
            "h-[30px] cursor-pointer rounded-lg px-2.5 text-[13px] font-semibold whitespace-nowrap text-muted-foreground md:h-8 md:px-3 md:text-sm",
            view === v &&
              "bg-card text-foreground shadow-[0_1px_2px_rgba(0,0,0,.08)]",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );

  if (!cards) return <Page title={TITLE} chip={null} />;

  if (cards.length === 0)
    return (
      <Page title={TITLE} chip="local">
        {answered.length ? (
          <>
            <EmptyState
              Icon={CheckCheck}
              title={`All ${plural(answered.length, "person", "people")} have a category`}
              actions={
                <Button onClick={() => navigate("/overview")}>
                  See Overview
                </Button>
              }
            >
              Every payment to a person has a category now, and future ones will
              get the same.
            </EmptyState>
            <div className="max-w-[680px]">
              <AnsweredPanel
                answered={answered}
                catById={catById}
                onChange={change}
              />
            </div>
          </>
        ) : (
          <EmptyState
            Icon={Users}
            title="No payments to people yet"
            actions={
              <Button onClick={() => navigate("/add")}>
                <FileUp aria-hidden="true" />
                Add statement
              </Button>
            }
          >
            When a statement has payments to people, Hushbook asks you what they
            were for, one person at a time.
          </EmptyState>
        )}
      </Page>
    );

  const card =
    cards.find(
      (c) =>
        focus &&
        (`${c.payeeKey}|${c.direction}` === focus ||
          `${c.payeeKey}|` === focus),
    ) ?? cards[0];
  return (
    <Page title={TITLE} chip={null} actions={header}>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3.5">
        <span className="tabular-nums">
          <b>
            {answered.length} of {total}
          </b>{" "}
          answered
        </span>
        <span className="h-2 overflow-hidden rounded bg-chart-track">
          <i
            className="block h-full rounded bg-primary transition-[width]"
            style={{
              width: `${(answered.length / Math.max(total, 1)) * 100}%`,
            }}
          />
        </span>
      </div>

      <div className="grid items-start gap-4 md:gap-[22px] lg:grid-cols-[minmax(0,1fr)_300px]">
        {view === "one" ? (
          <QuestionCardView
            card={card}
            cats={cats}
            onAnswer={(id) => void answer(card, id)}
            onSkip={() => void skipPayee(db, card.payeeKey)}
          />
        ) : (
          <ListView
            cards={cards}
            cats={cats}
            onAnswer={(c, id) => void answer(c, id)}
          />
        )}

        <aside className="flex min-w-0 flex-col gap-4 md:gap-[22px]">
          <AnsweredPanel
            answered={answered}
            catById={catById}
            onChange={change}
          />
          <Panel>
            <IconHeading
              Icon={Lock}
              className="mb-1 [&_h2]:font-sans [&_h2]:text-base [&_svg]:size-4"
            >
              People never leave this device
            </IconHeading>
            <p className="m-0 text-[13px] text-muted-foreground">
              Names and UPI IDs are only used here, to ask you. They're never
              sent to Gemini.
            </p>
          </Panel>
        </aside>
      </div>
    </Page>
  );
}
