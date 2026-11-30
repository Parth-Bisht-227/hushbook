// "Restore from backup": pick a Hushbook backup file, see what's in it, confirm, restore.
// Used in Settings and on Home (a returning user on a new phone), so it's one tap from either.
import { useId, useState, type ReactNode } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { toast } from "sonner";
import { Confirm } from "@/components/confirm";
import { db } from "@/db/db";
import { readBackup, restoreBackup, type BackupInfo } from "@/db/backup";
import { plural } from "@/lib/format";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export function RestoreBackup({ children, onRestored }: { children: (pick: () => void) => ReactNode; onRestored?: () => void }) {
  const id = useId();
  const [restore, setRestore] = useState<BackupInfo | null>(null);
  const entries = useLiveQuery(() => db.transactions.count()) ?? 0;
  const pick = () => (document.getElementById(id) as HTMLInputElement | null)?.click();
  return (
    <>
      {children(pick)}
      <input
        id={id}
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
      <Confirm
        open={!!restore}
        onOpenChange={(o) => !o && setRestore(null)}
        title="Restore this backup?"
        action="Replace and restore"
        onConfirm={async () => {
          await restoreBackup(restore!);
          toast(`Restored ${plural(restore!.entries, "entry", "entries")}`);
          onRestored?.();
        }}
      >
        <p className="m-0">
          The backup{restore?.exportedAt ? ` from ${day(restore.exportedAt)}` : ""} has{" "}
          <b>{plural(restore?.entries ?? 0, "entry", "entries")}</b>.{" "}
          {entries ? `It replaces everything here now (${plural(entries, "entry", "entries")}).` : "It's added to this browser."}
        </p>
      </Confirm>
    </>
  );
}
