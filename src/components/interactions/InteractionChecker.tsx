"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ImageOff,
  Loader2,
  Type,
} from "lucide-react";
import { AiSleepingState } from "@/components/ai/AiSleepingState";
import type { AiSleepingReason } from "@/components/ai/AiSleepingState";
import {
  MAX_IMAGE_DATA_URL_LENGTH,
  type InteractionRequest,
  type InteractionResponse,
  type InteractionResult,
} from "@/lib/schemas";

type CheckResult = Extract<InteractionResponse, { status: "ok" }>;

const RISK_STYLES: Record<
  InteractionResult["riskLevel"],
  { badge: string; label: string; icon: typeof CheckCircle2 }
> = {
  SAFE: {
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    label: "Looks safe",
    icon: CheckCircle2,
  },
  CAUTION: {
    badge: "bg-amber-50 text-amber-800 ring-amber-600/20",
    label: "Use caution",
    icon: AlertTriangle,
  },
  AVOID: {
    badge: "bg-rose-50 text-rose-700 ring-rose-600/20",
    label: "Best avoided",
    icon: AlertTriangle,
  },
};

const SEVERITY_STYLES: Record<string, string> = {
  LOW: "bg-zinc-100 text-zinc-600",
  MEDIUM: "bg-amber-100 text-amber-800",
  HIGH: "bg-rose-100 text-rose-700",
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not read that image."));
    image.src = src;
  });
}

/**
 * Compress client-side before upload: max side 1024px, JPEG quality 0.75,
 * stepping quality down if the data URL is still larger than the server limit.
 */
async function compressImage(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await loadImage(objectUrl);
    const maxSide = 1024;
    const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser can't process images.");
    context.drawImage(image, 0, 0, width, height);

    let quality = 0.75;
    let dataUrl = canvas.toDataURL("image/jpeg", quality);
    while (dataUrl.length > MAX_IMAGE_DATA_URL_LENGTH && quality > 0.4) {
      quality -= 0.1;
      dataUrl = canvas.toDataURL("image/jpeg", quality);
    }
    if (dataUrl.length > MAX_IMAGE_DATA_URL_LENGTH) {
      throw new Error("That photo is still too large — try a smaller one.");
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function InteractionChecker({
  profileIncomplete,
}: {
  profileIncomplete: boolean;
}) {
  const [mode, setMode] = useState<"text" | "photo">("text");
  const [food, setFood] = useState("");
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sleeping, setSleeping] = useState<AiSleepingReason | null>(null);
  const [result, setResult] = useState<CheckResult | null>(null);
  const lastPayload = useRef<InteractionRequest | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);

  async function onPickFile(file: File | undefined) {
    setError(null);
    setResult(null);
    setSleeping(null);
    if (!file) {
      setImageDataUrl(null);
      return;
    }
    if (!file.type.startsWith("image/")) {
      setError("That file isn't an image. Pick a photo of your food.");
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setError("That photo is very large. Try one under 12 MB.");
      return;
    }
    try {
      setBusy(true);
      setImageDataUrl(await compressImage(file));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not read that image.");
    } finally {
      setBusy(false);
    }
  }

  async function runCheck(payload: InteractionRequest) {
    lastPayload.current = payload;
    setBusy(true);
    setError(null);
    setSleeping(null);
    try {
      const response = await fetch("/api/interactions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as
        | InteractionResponse
        | { error?: string };

      if (!response.ok) {
        setError(
          "error" in data && data.error
            ? data.error
            : "That didn't work. Please try again.",
        );
        setResult(null);
        return;
      }

      if ("status" in data && data.status === "sleeping") {
        setSleeping(data.reason);
        setResult(null);
        return;
      }

      setResult(data as CheckResult);
    } catch {
      setError("You may be offline. Reconnect and try again.");
      setResult(null);
    } finally {
      setBusy(false);
    }
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mode === "text") {
      const trimmed = food.trim();
      if (!trimmed) {
        setError("Type a food or dish to check.");
        return;
      }
      await runCheck({ mode: "text", food: trimmed });
      return;
    }
    if (!imageDataUrl) {
      setError("Add or take a photo first.");
      return;
    }
    await runCheck({ mode: "photo", image: imageDataUrl });
  }

  function retry() {
    if (lastPayload.current) void runCheck(lastPayload.current);
  }

  const risk = result ? RISK_STYLES[result.data.riskLevel] : null;
  const RiskIcon = risk?.icon;

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <h2 className="font-semibold text-zinc-900">Check a food</h2>
      <p className="mt-1 text-sm leading-6 text-zinc-600">
        Type a dish or snap a photo. VitalPlate compares it against the
        medications and allergies in your safety profile.
      </p>

      <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">
        AI-assisted informational guidance, not medical advice. Consult your
        doctor or pharmacist before changing medication or diet.
      </p>

      {profileIncomplete ? (
        <p className="mt-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800">
          Your safety profile is empty, so this check is generic. Add your
          medications and allergies above for a result tailored to you.
        </p>
      ) : null}

      <div className="mt-4 flex gap-2" role="group" aria-label="Input mode">
        <button
          type="button"
          aria-pressed={mode === "text"}
          onClick={() => setMode("text")}
          className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-semibold transition ${
            mode === "text"
              ? "bg-zinc-900 text-white"
              : "border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
          }`}
        >
          <Type className="size-4" aria-hidden="true" />
          Type it
        </button>
        <button
          type="button"
          aria-pressed={mode === "photo"}
          onClick={() => setMode("photo")}
          className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-semibold transition ${
            mode === "photo"
              ? "bg-zinc-900 text-white"
              : "border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
          }`}
        >
          <Camera className="size-4" aria-hidden="true" />
          Photo
        </button>
      </div>

      <form onSubmit={onSubmit} className="mt-4 space-y-3">
        {mode === "text" ? (
          <label className="block text-xs font-medium text-zinc-600">
            Food or dish
            <input
              type="text"
              value={food}
              onChange={(event) => setFood(event.target.value)}
              maxLength={300}
              placeholder="e.g. Grapefruit salad"
              className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200"
            />
          </label>
        ) : (
          <div>
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(event) => void onPickFile(event.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50"
            >
              <Camera className="size-4" aria-hidden="true" />
              {imageDataUrl ? "Retake photo" : "Take or choose a photo"}
            </button>

            {imageDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- user photo from a data URL, not a remote asset
              <img
                src={imageDataUrl}
                alt="Selected food"
                className="mt-3 max-h-64 w-full rounded-xl object-cover"
              />
            ) : (
              <p className="mt-3 flex items-center gap-2 rounded-xl bg-zinc-50 px-4 py-6 text-sm text-zinc-500">
                <ImageOff className="size-4" aria-hidden="true" />
                No photo yet. Photos are compressed on your device before upload.
              </p>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : null}
          {busy ? "Checking…" : "Check this food"}
        </button>
      </form>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </p>
      ) : null}

      {sleeping ? (
        <div className="mt-5">
          <AiSleepingState reason={sleeping} onRetry={retry} />
        </div>
      ) : null}

      {result && risk && RiskIcon ? (
        <div className="mt-5 space-y-4" aria-live="polite">
          <div className="rounded-2xl border border-zinc-200 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${risk.badge}`}
              >
                <RiskIcon className="size-3.5" aria-hidden="true" />
                {risk.label} · {result.data.riskLevel}
              </span>
              {result.cached ? (
                <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600">
                  Cached
                </span>
              ) : null}
              <span className="text-xs text-zinc-500">
                {result.foodName}
              </span>
            </div>

            <p className="mt-3 text-sm leading-6 text-zinc-700">
              {result.data.summary}
            </p>

            {result.ingredients.length > 0 ? (
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {result.ingredients.map((ingredient) => (
                  <li
                    key={ingredient}
                    className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] text-zinc-600"
                  >
                    {ingredient}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          {result.data.interactions.length > 0 ? (
            <ul className="space-y-2">
              {result.data.interactions.map((interaction, index) => (
                <li
                  key={`${interaction.trigger}-${index}`}
                  className="rounded-xl border border-zinc-200 bg-zinc-50 p-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-zinc-900">
                      {interaction.trigger}
                    </span>
                    <span className="text-xs text-zinc-500">
                      vs {interaction.medicationOrAllergy}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        SEVERITY_STYLES[interaction.severity] ??
                        SEVERITY_STYLES.LOW
                      }`}
                    >
                      {interaction.severity}
                    </span>
                  </div>
                  <p className="mt-1 text-sm leading-6 text-zinc-600">
                    {interaction.reason}
                  </p>
                  {interaction.timingTip ? (
                    <p className="mt-1 text-xs font-medium text-brand-700">
                      Tip: {interaction.timingTip}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              No specific conflicts were identified for this profile. Stay
              cautious with portion size and preparation.
            </p>
          )}

          <p className="text-xs leading-5 text-zinc-500">
            AI-assisted informational guidance, not medical advice. Consult your
            doctor or pharmacist.
          </p>
        </div>
      ) : null}
    </section>
  );
}
