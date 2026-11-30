// Settings: your data (backup / restore / clear, keeping it safe), what may go to Gemini, how the
// app looks, installing it, updates, feedback. Privacy keeps the receipt, your statements and the note about the cloud AI.
import { useEffect, useState } from "react";
import { Bug, Download, ExternalLink, HardDrive, LoaderCircle, RefreshCw, Smartphone, Sparkles, Star } from "lucide-react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Brand } from "@/components/brand";
import { Page } from "@/components/layout/Page";
import { Panel, PanelTitle } from "@/components/blocks";
import { Button } from "@/components/ui/button";
import { ThemeSwitch } from "@/components/theme-switch";
import { WhatMayGo, YourData } from "@/pages/Privacy";
import { promptInstall, useInstall } from "@/lib/install";
import { checkForUpdates, updateNow, useUpdateReady } from "@/lib/updates";

const REPO = "https://github.com/Parth-Bisht-227/hushbook";
const linkRow = "flex items-center gap-2.5 rounded-[10px] py-2 font-semibold text-primary underline-offset-4 hover:underline [&_svg]:size-[18px]";

/** Ask the browser not to clear Hushbook's storage on its own (it may, when space runs low). */
function KeepSafe() {
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [used, setUsed] = useState<number | null>(null);
  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersisted);
    void navigator.storage?.estimate?.().then((e) => setUsed(e.usage ?? null));
  }, []);
  const size = used === null ? "" : used < 1024 * 1024 ? `${Math.max(1, Math.round(used / 1024))} KB` : `${(used / 1024 / 1024).toFixed(1)} MB`;
  return (
    <Panel>
      <PanelTitle>Keep my data safe</PanelTitle>
      <p className="m-0 text-[15px] text-muted-foreground">
        When storage runs low, a browser may clear a website's data on its own.{size && ` Hushbook uses ${size} on this device.`}
      </p>
      {persisted ? (
        <p className="m-0 mt-3 flex items-start gap-2 text-[15px] font-semibold text-device-foreground">
          <HardDrive className="mt-0.5 size-[18px] shrink-0" aria-hidden="true" />
          Protected from automatic clean-up. You can still delete it yourself any time with Clear everything.
        </p>
      ) : (
        navigator.storage?.persist && (
          <Button
            variant="outline"
            className="mt-3 w-fit"
            onClick={async () => {
              const ok = await navigator.storage.persist();
              setPersisted(ok);
              toast(ok ? "Protected: the browser won't clear Hushbook's data on its own." : "The browser said not yet. It usually agrees once Hushbook is installed; a backup file is always safest.");
            }}
          >
            <HardDrive aria-hidden="true" />
            Protect from automatic clean-up
          </Button>
        )
      )}
    </Panel>
  );
}

function About() {
  const ready = useUpdateReady();
  const [checking, setChecking] = useState(false);
  const built = new Date(__BUILD_TIME__).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
  return (
    <Panel>
      <PanelTitle>About &amp; help</PanelTitle>
      <p className="m-0 text-[15px] text-muted-foreground">Version from {built}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {ready ? (
          <Button onClick={() => updateNow()}>
            <RefreshCw aria-hidden="true" />
            Update now
          </Button>
        ) : (
          <Button
            variant="outline"
            disabled={checking}
            onClick={async () => {
              setChecking(true);
              const found = await checkForUpdates();
              setChecking(false);
              if (!found) toast(navigator.onLine ? "You have the latest version." : "You're offline. Check again once you're online.");
            }}
          >
            {checking ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <RefreshCw aria-hidden="true" />}
            Check for updates
          </Button>
        )}
      </div>
      <div className="mt-2 flex flex-col">
        <Link to="/welcome" className={linkRow}>
          <Sparkles aria-hidden="true" />
          See the intro again
        </Link>
        <a href={`${REPO}/issues/new`} target="_blank" rel="noreferrer" className={linkRow}>
          <Bug aria-hidden="true" />
          Report a bug or suggest something
          <ExternalLink className="size-3.5! opacity-70" aria-hidden="true" />
        </a>
        <a href={REPO} target="_blank" rel="noreferrer" className={linkRow}>
          <Star aria-hidden="true" />
          Like it? Star Hushbook on GitHub
          <ExternalLink className="size-3.5! opacity-70" aria-hidden="true" />
        </a>
      </div>
    </Panel>
  );
}

function InstallApp() {
  const s = useInstall();
  return (
    <Panel>
      <PanelTitle>Install the app</PanelTitle>
      {s === "installed" ? (
        <p className="m-0 text-[15px]">Hushbook is installed on this device. It opens in its own window and works offline.</p>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="m-0 text-[15px] text-muted-foreground">
            Opens in its own window, from your home screen, and works offline. Your data stays in this browser either way.
          </p>
          {s === "ready" && (
            <Button className="w-fit" onClick={() => void promptInstall()}>
              <Download aria-hidden="true" />
              Install Hushbook
            </Button>
          )}
          {s === "ios" && (
            <p className="m-0 flex items-start gap-2 text-[15px]">
              <Smartphone className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              In Safari, tap Share, then “Add to Home Screen”.
            </p>
          )}
          {s === "menu" && (
            <p className="m-0 flex items-start gap-2 text-[15px]">
              <Smartphone className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              Open the browser menu (⋮) and choose “Install app” or “Add to Home screen”.
            </p>
          )}
        </div>
      )}
    </Panel>
  );
}

export default function SettingsPage() {
  return (
    <Page title="Settings" chip="local">
      <div className="grid items-start gap-4 md:gap-[22px] xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4 md:gap-[22px]">
          <YourData />
          <KeepSafe />
          <WhatMayGo />
        </div>
        <div className="flex min-w-0 flex-col gap-4 md:gap-[22px]">
          <Panel>
            <PanelTitle>Appearance</PanelTitle>
            <ThemeSwitch labels className="w-full" />
          </Panel>
          <InstallApp />
          <About />
        </div>
      </div>
      <footer className="mt-auto flex flex-col items-center gap-1.5 pt-8 text-center text-[14px] text-muted-foreground">
        <Brand />
        <p className="m-0 mt-1 text-[16px] font-semibold text-foreground">Thank you for trying Hushbook! ❤️</p>
        <p className="m-0">Built with love by Parth.</p>
        <a
          href={REPO}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline"
        >
          Source code on GitHub
          <ExternalLink className="size-3.5" aria-hidden="true" />
        </a>
      </footer>
    </Page>
  );
}
