// Categories: every category with how often it's used. Rename any, change its emoji, add your own,
// delete ones you made (their entries and answers move to "Other").
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Page } from "@/components/layout/Page";
import { Panel, PanelTitle } from "@/components/blocks";
import { Button } from "@/components/ui/button";
import { db } from "@/db/db";
import type { Category } from "@/categorize/categories";
import { categoryColor } from "@/categorize/colors";
import { addCategory } from "@/pipeline/pipeline";
import { plural, rupees } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useSheetStyle } from "@/lib/useKeyboardInset";

const GROUPS: [Category["type"], string][] = [
  ["expense", "Spending"],
  ["income", "Money in"],
  ["savings", "Savings"],
  ["transfer", "Transfers"],
];
const field = "h-11 w-full rounded-[10px] border border-input bg-card px-3 text-[16px]";

function Editor({ cat, uses, onClose }: { cat: Category | "new"; uses: number; onClose: () => void }) {
  const isNew = cat === "new";
  const [name, setName] = useState(isNew ? "" : cat.name);
  const [emoji, setEmoji] = useState(isNew ? "🏷️" : cat.emoji);
  const [type, setType] = useState<Category["type"]>(isNew ? "expense" : cat.type);
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <form
      className="flex flex-col gap-3.5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!name.trim()) return;
        if (isNew) {
          const id = await addCategory(db, name, type);
          await db.categories.update(id, { emoji: emoji || "🏷️" });
          toast(`Added ${name.trim()}`);
        } else {
          await db.categories.update(cat.id, { name: name.trim(), emoji: emoji || cat.emoji });
          toast("Saved");
        }
        onClose();
      }}
    >
      <div className="grid grid-cols-[72px_minmax(0,1fr)] gap-3">
        <label className="flex flex-col gap-1.5 text-[14px] font-semibold">
          Emoji
          <input value={emoji} onChange={(e) => setEmoji([...e.target.value].slice(-2).join(""))} className={cn(field, "text-center text-[20px]")} aria-label="Emoji" />
        </label>
        <label className="flex flex-col gap-1.5 text-[14px] font-semibold">
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} autoFocus={isNew} className={field} placeholder="e.g. Pets" />
        </label>
      </div>
      {isNew && (
        <div role="radiogroup" aria-label="Kind" className="grid grid-cols-2 gap-0.5 rounded-[11px] bg-muted p-[3px]">
          {(
            [
              ["expense", "Spending"],
              ["income", "Money in"],
            ] as const
          ).map(([t, l]) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={type === t}
              onClick={() => setType(t)}
              className={cn("h-9 cursor-pointer rounded-lg text-[15px] font-semibold text-muted-foreground", type === t && "bg-card text-foreground shadow-[0_1px_2px_rgba(0,0,0,.08)]")}
            >
              {l}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="flex-1" disabled={!name.trim()}>
          {isNew ? "Add category" : "Save"}
        </Button>
        {!isNew && cat.custom && !confirmDelete && (
          <Button type="button" variant="outline" className="text-destructive" onClick={() => setConfirmDelete(true)}>
            <Trash2 aria-hidden="true" />
            Delete
          </Button>
        )}
      </div>
      {!isNew && confirmDelete && (
        <div className="flex flex-col gap-2 rounded-[12px] border border-destructive/50 p-3">
          <p className="m-0 text-[15px]">
            Delete <b>{cat.name}</b>? {uses ? `Its ${plural(uses, "entry", "entries")} and answers move to “Other”.` : "Nothing uses it yet."}
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={async () => {
                const other = cat.type === "income" ? "other-income" : "other-expense";
                await db.transaction("rw", db.transactions, db.rules, db.categories, async () => {
                  await db.transactions.where("categoryId").equals(cat.id).modify({ categoryId: other });
                  await db.rules.filter((r) => r.categoryId === cat.id).modify({ categoryId: other });
                  await db.categories.delete(cat.id);
                });
                toast(`Deleted ${cat.name}`);
                onClose();
              }}
            >
              Delete
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}

export default function CategoriesPage() {
  const data = useLiveQuery(async () => {
    const [cats, txns] = await Promise.all([db.categories.toArray(), db.transactions.toArray()]);
    const use = new Map<string, { n: number; total: number }>();
    for (const t of txns) {
      if (!t.categoryId || t.status !== "done") continue;
      const u = use.get(t.categoryId) ?? { n: 0, total: 0 };
      u.n++;
      u.total += t.amount;
      use.set(t.categoryId, u);
    }
    return { cats, use };
  });
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const sheetStyle = useSheetStyle(!!editing);
  if (!data) return <Page title="Categories" chip="local" />;

  return (
    <Page
      title="Categories"
      chip="local"
      actions={
        <Button size="sm" onClick={() => setEditing("new")}>
          <Plus aria-hidden="true" />
          New
        </Button>
      }
    >
      {(() => {
        const panel = (type: Category["type"], label: string, wide: boolean) => {
          const list = data.cats
            .filter((c) => c.type === type)
            .sort((a, b) => (data.use.get(b.id)?.n ?? 0) - (data.use.get(a.id)?.n ?? 0) || a.name.localeCompare(b.name));
          if (!list.length) return null;
          return (
            <Panel key={type} className="px-2 py-2 md:px-3">
              <PanelTitle className="mb-1 px-2">{label}</PanelTitle>
              {/* long lists flow into columns on wide screens instead of one tall strip */}
              <div className={cn("grid gap-x-2", wide && "sm:grid-cols-2 lg:grid-cols-3")}>
                {list.map((c) => {
                  const u = data.use.get(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setEditing(c)}
                      className="flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-[10px] px-2 py-2 text-left hover:bg-accent"
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-full text-[18px]" style={{ background: `color-mix(in oklab, ${categoryColor(c.id, c.type)} 22%, transparent)` }} aria-hidden="true">
                        {c.emoji}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-semibold">
                          {c.name}
                          {c.custom && <span className="ml-1.5 text-[12px] font-normal text-muted-foreground">yours</span>}
                        </span>
                        <span className="text-[13px] text-muted-foreground tabular-nums">{u ? `${plural(u.n, "entry", "entries")} · ${rupees(Math.round(u.total))}` : "Not used yet"}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </Panel>
          );
        };
        return (
          <div className="flex w-full max-w-[1180px] flex-col gap-4 md:gap-[22px]">
            {panel("expense", "Spending", true)}
            <div className="grid items-start gap-4 md:gap-[22px] lg:grid-cols-3">
              {GROUPS.filter(([t]) => t !== "expense").map(([t, l]) => panel(t, l, false))}
            </div>
          </div>
        );
      })()}

      <DialogPrimitive.Root open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <DialogPrimitive.Content
            style={sheetStyle}
            className={cn(
              "fixed z-50 flex flex-col gap-3.5 overflow-y-auto border border-border bg-background shadow-lg outline-none",
              "inset-x-0 bottom-0 max-h-[90dvh] rounded-t-[18px] px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]",
              "sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[440px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[16px] sm:p-5",
            )}
          >
            <div className="flex items-center justify-between gap-3">
              <DialogPrimitive.Title className="m-0 font-display text-[20px] font-semibold">{editing === "new" ? "New category" : "Edit category"}</DialogPrimitive.Title>
              <DialogPrimitive.Description className="sr-only">Name and emoji</DialogPrimitive.Description>
              <DialogPrimitive.Close className="grid size-9 cursor-pointer place-items-center rounded-full hover:bg-accent" aria-label="Close">
                <X className="size-5" />
              </DialogPrimitive.Close>
            </div>
            {editing && (
              <Editor key={editing === "new" ? "new" : editing.id} cat={editing} uses={editing === "new" ? 0 : (data.use.get(editing.id)?.n ?? 0)} onClose={() => setEditing(null)} />
            )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </Page>
  );
}
