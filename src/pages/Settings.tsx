// Settings: how the app looks, installing it, your data (backup / restore / clear) and what may go
// to Gemini. Privacy keeps the receipt, your statements and the note about the cloud AI.
import { Download, ExternalLink, Smartphone } from "lucide-react";
import { Brand } from "@/components/brand";
import { Page } from "@/components/layout/Page";
import { Panel, PanelTitle } from "@/components/blocks";
import { Button } from "@/components/ui/button";
import { ThemeSwitch } from "@/components/theme-switch";
import { WhatMayGo, YourData } from "@/pages/Privacy";
import { promptInstall, useInstall } from "@/lib/install";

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
          <WhatMayGo />
        </div>
        <div className="flex min-w-0 flex-col gap-4 md:gap-[22px]">
          <Panel>
            <PanelTitle>Appearance</PanelTitle>
            <ThemeSwitch labels className="w-full" />
          </Panel>
          <InstallApp />
        </div>
      </div>
      <footer className="mt-auto flex flex-col items-center gap-1.5 pt-8 text-center text-[14px] text-muted-foreground">
        <Brand />
        <p className="m-0 mt-1 text-[16px] font-semibold text-foreground">Thank you for trying Hushbook! ❤️</p>
        <p className="m-0">Built with love &amp; tokens by Parth &amp; Claude.</p>
        <a
          href="https://github.com/Parth-Bisht-227/hushbook"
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
