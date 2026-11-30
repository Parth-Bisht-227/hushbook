// Keeping the app up to date (phones keep apps and tabs alive for days, so a reload rarely happens).
// The service worker file (/sw.js, a few KB, never cached by Hosting) is re-checked when the app
// opens, whenever it comes back to the front, and once an hour while it stays open. If it changed,
// the new version downloads in the background and a toast offers "Update"; nothing reloads by surprise.
// Also: if another window (a newer version) upgrades the local database, this one offers a reload
// instead of breaking quietly.
import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { registerSW } from "virtual:pwa-register";
import { db } from "@/db/db";

const HOUR = 60 * 60 * 1000;
let registration: ServiceWorkerRegistration | undefined;
let ready = false; // a new version is downloaded and waiting
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

const applyUpdate = registerSW({
  immediate: true,
  onNeedRefresh() {
    ready = true;
    notify();
    toast("A new version of Hushbook is ready", {
      id: "update",
      duration: Infinity,
      action: { label: "Update", onClick: () => void applyUpdate(true) },
    });
  },
  onRegisteredSW(_url, r) {
    registration = r;
    if (!r) return;
    setInterval(() => void checkForUpdates(), HOUR);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") void checkForUpdates();
    });
  },
});

/** Ask the server whether /sw.js changed. Returns true when an update is waiting. */
export async function checkForUpdates(): Promise<boolean> {
  if (!registration || !navigator.onLine) return ready;
  try {
    await registration.update();
  } catch {
    // offline or the server is unreachable: try again next time
  }
  return ready;
}

export function updateNow(): void {
  if (ready) void applyUpdate(true);
  else location.reload();
}

export function useUpdateReady(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => ready,
  );
}

// Another window opened a newer version and upgraded the database: this window's code is now old.
db.on("versionchange", () => {
  db.close();
  toast("Hushbook was updated in another window", {
    id: "versionchange",
    duration: Infinity,
    action: { label: "Reload", onClick: () => updateNow() },
  });
  return false;
});

// This window's code is older than the data (the database was upgraded by a newer version).
db.open().catch((e: unknown) => {
  if ((e as { name?: string })?.name !== "VersionError") return;
  setTimeout(() => toast("Hushbook needs to update to open your data", {
    id: "version-error",
    duration: Infinity,
    action: { label: "Update", onClick: () => updateNow() },
  }), 800); // after the toast area has mounted
  void checkForUpdates();
});
