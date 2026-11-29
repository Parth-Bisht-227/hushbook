// Category picker: a bottom sheet on phones, a small dialog on laptops.
// Search (names + everyday words, all local) · Suggested (the payment's hint + your most-used) ·
// common categories as tappable chips · "More categories" · "+ New category" with Cancel.
import { useMemo, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Dialog as DialogPrimitive } from "radix-ui";
import { ChevronDown, Plus, Search, Sparkles, X } from "lucide-react";
import { db } from "@/db/db";
import type { Category } from "@/categorize/categories";
import { CATEGORY_WORDS, COMMON } from "@/categorize/words";
import { addCategory } from "@/pipeline/pipeline";
import type { Direction } from "@/core/types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useSheetStyle } from "@/lib/useKeyboardInset";

export type Suggestion = { id: string; why: string };

const GROUP_LABEL: Record<Category["type"], string> = {
  expense: "Spending",
  income: "Money in",
  savings: "Savings",
  transfer: "Transfers",
};

/** Your most-used categories (from your answers), most first. */
export function useFavourites(): string[] {
  return (
    useLiveQuery(async () => {
      const counts = new Map<string, number>();
      await db.rules.each((r) => counts.set(r.categoryId, (counts.get(r.categoryId) ?? 0) + 1));
      await db.transactions
        .where("status")
        .equals("done")
        .filter((t) => t.source === "user" && !!t.categoryId)
        .each((t) => counts.set(t.categoryId!, (counts.get(t.categoryId!) ?? 0) + 1));
      return [...counts].sort((a, b) => b[1] - a[1]).map(([id]) => id);
    }) ?? []
  );
}

function score(c: Category, q: string): number {
  const name = c.name.toLowerCase();
  if (name.startsWith(q)) return 3;
  if (name.split(/[\s&]+/).some((w) => w.startsWith(q))) return 2;
  if (name.includes(q)) return 1.5;
  const words = (CATEGORY_WORDS[c.id] ?? "").split(" ");
  if (words.some((w) => w.startsWith(q))) return 1;
  return 0;
}

function Chip({ c, onPick, note, strong }: { c: Category; onPick: (id: string) => void; note?: string; strong?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => onPick(c.id)}
      className={cn(
        "flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-xl border border-border bg-card px-2.5 py-1.5 text-left text-[15px] leading-tight font-semibold transition-colors hover:border-primary focus-visible:border-primary",
        strong && "border-primary bg-device-soft text-device-foreground",
      )}
    >
      <span aria-hidden="true" className="text-[18px] leading-none">
        {c.emoji}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate">{c.name}</span>
        {note && <small className="truncate text-[12px] font-normal opacity-80">{note}</small>}
      </span>
    </button>
  );
}

export function CategoryPicker({
  open,
  onOpenChange,
  cats,
  direction,
  onPick,
  suggestions = [],
  title = "Choose a category",
  subtitle,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cats: Category[];
  direction: Direction;
  onPick: (id: string) => void;
  suggestions?: Suggestion[];
  title?: string;
  subtitle?: string;
}) {
  const [q, setQ] = useState("");
  const [more, setMore] = useState(false);
  const [making, setMaking] = useState(false);
  const [newName, setNewName] = useState("");
  const favourites = useFavourites();
  const search = useRef<HTMLInputElement>(null);
  const byId = useMemo(() => new Map(cats.map((c) => [c.id, c])), [cats]);
  const sheetStyle = useSheetStyle(open);

  const reset = () => {
    setQ("");
    setMore(false);
    setMaking(false);
    setNewName("");
  };
  const pick = (id: string) => {
    onPick(id);
    onOpenChange(false);
    reset();
  };

  // suggestions first, then your 4 most-used that fit this direction
  const fits = (c: Category) => (direction === "credit" ? c.type !== "expense" : c.type !== "income");
  const suggested: { c: Category; why: string }[] = [];
  for (const s of suggestions) {
    const c = byId.get(s.id);
    if (c && !suggested.some((x) => x.c.id === c.id)) suggested.push({ c, why: s.why });
  }
  for (const id of favourites) {
    const c = byId.get(id);
    if (suggested.length >= 5) break;
    if (c && fits(c) && !suggested.some((x) => x.c.id === c.id)) suggested.push({ c, why: "you use often" });
  }

  const query = q.trim().toLowerCase();
  const results = query
    ? cats
        .map((c) => ({ c, s: score(c, query) }))
        .filter((x) => x.s > 0)
        .sort((a, b) => b.s - a.s || a.c.name.localeCompare(b.c.name))
        .map((x) => x.c)
    : [];

  const common = COMMON[direction].map((id) => byId.get(id)).filter(Boolean) as Category[];
  const shown = new Set([...common.map((c) => c.id), ...suggested.map((s) => s.c.id)]);
  const order: Category["type"][] = direction === "credit" ? ["income", "transfer", "savings", "expense"] : ["expense", "transfer", "savings", "income"];
  const rest = order.map((type) => ({ type, list: cats.filter((c) => c.type === type && !shown.has(c.id)) })).filter((g) => g.list.length);

  const grid = "grid grid-cols-2 gap-2 sm:grid-cols-3";

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) reset();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          style={sheetStyle}
          onOpenAutoFocus={(e) => {
            // phones: show the chips first; the keyboard opens only when you tap search
            e.preventDefault();
            if (!window.matchMedia("(pointer: coarse)").matches) search.current?.focus();
          }}
          className={cn(
            "fixed z-50 flex flex-col gap-3 border border-border bg-background shadow-lg outline-none",
            "inset-x-0 bottom-0 max-h-[88dvh] rounded-t-[18px] px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom",
            "sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:max-h-[80dvh] sm:w-[560px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[16px] sm:p-5",
          )}
        >
          <div aria-hidden="true" className="mx-auto h-1 w-10 shrink-0 rounded-full bg-border sm:hidden" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <DialogPrimitive.Title className="m-0 font-display text-[20px] leading-tight font-semibold">{title}</DialogPrimitive.Title>
              {subtitle ? (
                <DialogPrimitive.Description className="m-0 mt-0.5 truncate text-[14px] text-muted-foreground">{subtitle}</DialogPrimitive.Description>
              ) : (
                <DialogPrimitive.Description className="sr-only">Search or tap a category</DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-accent" aria-label="Close">
              <X className="size-5" />
            </DialogPrimitive.Close>
          </div>

          <label className="flex h-11 shrink-0 items-center gap-2 rounded-[12px] border border-input bg-card px-3 focus-within:border-primary">
            <Search className="size-[18px] shrink-0 text-muted-foreground" aria-hidden="true" />
            <input
              ref={search}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && results[0]) pick(results[0].id);
              }}
              placeholder="Search: maid, petrol, rent, Netflix…"
              aria-label="Search categories"
              className="min-w-0 flex-1 bg-transparent text-[16px] outline-none"
            />
            {q && (
              <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="cursor-pointer text-muted-foreground">
                <X className="size-4" />
              </button>
            )}
          </label>

          <div className="-mx-1 flex min-h-0 flex-col gap-4 overflow-y-auto px-1 pb-1">
            {query ? (
              <section className="flex flex-col gap-2">
                {results.length ? (
                  <div className={grid}>
                    {results.map((c) => (
                      <Chip key={c.id} c={c} onPick={pick} note={GROUP_LABEL[c.type]} />
                    ))}
                  </div>
                ) : (
                  <p className="m-0 text-[15px] text-muted-foreground">No category matches “{q.trim()}”.</p>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setNewName(q.trim());
                    setMaking(true);
                  }}
                  className="flex w-fit cursor-pointer items-center gap-1.5 text-[15px] font-semibold text-primary"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  Make “{q.trim()}” a new category
                </button>
              </section>
            ) : (
              <>
                {suggested.length > 0 && (
                  <section className="flex flex-col gap-2">
                    <h3 className="m-0 flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground">
                      <Sparkles className="size-3.5" aria-hidden="true" />
                      Suggested
                    </h3>
                    <div className={grid}>
                      {suggested.map(({ c, why }, i) => (
                        <Chip key={c.id} c={c} onPick={pick} note={why} strong={i === 0 && why !== "you use often"} />
                      ))}
                    </div>
                  </section>
                )}
                <section className="flex flex-col gap-2">
                  <h3 className="m-0 text-[13px] font-semibold text-muted-foreground">
                    {direction === "credit" ? "Money in" : "Common"}
                  </h3>
                  <div className={grid}>
                    {common
                      .filter((c) => !suggested.some((s) => s.c.id === c.id))
                      .map((c) => (
                        <Chip key={c.id} c={c} onPick={pick} />
                      ))}
                  </div>
                </section>
                {more ? (
                  rest.map((g) => (
                    <section key={g.type} className="flex flex-col gap-2">
                      <h3 className="m-0 text-[13px] font-semibold text-muted-foreground">{GROUP_LABEL[g.type]}</h3>
                      <div className={grid}>
                        {g.list.map((c) => (
                          <Chip key={c.id} c={c} onPick={pick} />
                        ))}
                      </div>
                    </section>
                  ))
                ) : (
                  <button
                    type="button"
                    onClick={() => setMore(true)}
                    className="flex w-fit cursor-pointer items-center gap-1 text-[15px] font-semibold text-primary"
                  >
                    More categories ({rest.reduce((n, g) => n + g.list.length, 0)})
                    <ChevronDown className="size-4" aria-hidden="true" />
                  </button>
                )}
              </>
            )}

            {making ? (
              <form
                className="flex flex-col gap-2 rounded-[12px] border border-border bg-card p-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newName.trim()) return;
                  pick(await addCategory(db, newName, direction === "credit" ? "income" : "expense"));
                }}
              >
                <label className="text-[14px] font-semibold" htmlFor="new-cat">
                  New {direction === "credit" ? "money-in" : "spending"} category
                </label>
                <div className="flex gap-2">
                  <input
                    id="new-cat"
                    autoFocus
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        e.preventDefault();
                        e.stopPropagation();
                        setMaking(false);
                      }
                    }}
                    placeholder={direction === "credit" ? "e.g. Diwali bonus" : "e.g. Wedding gifts"}
                    className="h-10 min-w-0 flex-1 rounded-[10px] border border-input bg-background px-3 text-[16px]"
                  />
                  <Button type="submit" size="sm" className="h-10" disabled={!newName.trim()}>
                    Add
                  </Button>
                  <Button type="button" size="sm" variant="ghost" className="h-10" onClick={() => setMaking(false)}>
                    Cancel
                  </Button>
                </div>
              </form>
            ) : (
              !query && (
                <button
                  type="button"
                  onClick={() => setMaking(true)}
                  className="flex w-fit cursor-pointer items-center gap-1.5 text-[15px] font-semibold text-muted-foreground hover:text-foreground"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  New category
                </button>
              )
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
