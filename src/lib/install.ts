// "Install app": Chrome fires `beforeinstallprompt` once the app is installable (often before the
// Settings page is open), so it's caught here at startup and kept until the user taps Install.
// iPhone Safari has no such event: it installs from Share → Add to Home Screen.
import { useSyncExternalStore } from "react";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

let deferred: InstallEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // we show our own button instead of the browser's mini bar
    deferred = e as InstallEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    deferred = null;
    notify();
  });
}

export type InstallState = "installed" | "ready" | "ios" | "menu";

function state(): InstallState {
  if (installed || window.matchMedia("(display-mode: standalone)").matches) return "installed";
  if (deferred) return "ready";
  if (/iPhone|iPad|iPod/.test(navigator.userAgent)) return "ios";
  return "menu"; // installable from the browser menu, or the browser can't install apps
}

export function useInstall(): InstallState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    state,
  );
}

export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  await deferred.prompt();
  const { outcome } = await deferred.userChoice;
  deferred = null;
  notify();
  return outcome === "accepted";
}
