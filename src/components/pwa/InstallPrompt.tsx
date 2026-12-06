"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt: () => Promise<void>;
}

const DISMISS_KEY = "vp:install-dismissed-at";
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;

type Mode = "hidden" | "ios" | "install";

function isStandalone(): boolean {
  if (window.matchMedia("(display-mode: standalone)").matches) return true;
  return (
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function InstallPrompt() {
  const [mode, setMode] = useState<Mode>("hidden");
  const [promptEvent, setPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (isStandalone()) return;

    const dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY) ?? "0");
    if (Number.isFinite(dismissedAt) && Date.now() - dismissedAt < SNOOZE_MS) {
      return;
    }

    if (isIos()) {
      // Browser capability detection must happen after mount so the server
      // (which has no window) and the client render the same initial markup.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMode("ios");
      return;
    }

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as BeforeInstallPromptEvent);
      setMode("install");
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () =>
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  function dismiss() {
    window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setMode("hidden");
    setPromptEvent(null);
  }

  async function install() {
    if (!promptEvent) return;
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === "accepted") {
      setMode("hidden");
    }
    setPromptEvent(null);
  }

  if (mode === "hidden") return null;

  return (
    <aside
      aria-label="Install VitalPlate"
      className="fixed inset-x-3 bottom-24 z-40 rounded-2xl border border-brand-200 bg-white p-4 shadow-lg lg:bottom-4 lg:left-auto lg:right-4 lg:w-96"
    >
      <div className="flex items-start gap-3">
        <Image
          src="/icons/icon-192.png"
          alt=""
          width={44}
          height={44}
          className="rounded-xl"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-zinc-900">
            Keep VitalPlate on your home screen
          </p>
          {mode === "ios" ? (
            <p className="mt-1 text-xs leading-5 text-zinc-600">
              Tap <Share className="inline size-3.5" aria-hidden="true" />{" "}
              Share, then <strong>Add to Home Screen</strong>. It opens
              full-screen and works offline.
            </p>
          ) : (
            <p className="mt-1 text-xs leading-5 text-zinc-600">
              Install the app for one-tap access, a full-screen layout and
              offline support.
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss install prompt"
          className="rounded-lg p-1 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      {mode === "install" ? (
        <button
          type="button"
          onClick={install}
          className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        >
          <Download className="size-4" aria-hidden="true" />
          Add to home screen
        </button>
      ) : null}
    </aside>
  );
}
