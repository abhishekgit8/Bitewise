"use client";

import { useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Camera,
  ImageOff,
  Loader2,
  ShieldCheck,
  Sparkles,
  Type,
} from "lucide-react";
import { AiSleepingState } from "@/components/ai/AiSleepingState";
import type { AiSleepingReason } from "@/components/ai/AiSleepingState";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { RiskBadge } from "@/components/ui/RiskBadge";
import {
  MAX_IMAGE_DATA_URL_LENGTH,
  type InteractionRequest,
  type InteractionResponse,
  type InteractionResult,
} from "@/lib/schemas";

type CheckResult = Extract<InteractionResponse, { status: "ok" }>;

const RISK_PANEL: Record<InteractionResult["riskLevel"], string> = {
  SAFE: "status-safe",
  CAUTION: "status-caution",
  AVOID: "status-danger",
};

const SEVERITY_CHIP: Record<string, string> = {
  LOW: "border-line bg-surface-muted text-ink-soft",
  MEDIUM: "status-caution",
  HIGH: "status-danger",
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
  const reduceMotion = useReducedMotion() ?? false;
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
      setError(
        cause instanceof Error ? cause.message : "Could not read that image.",
      );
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

  return (
    <Card accent="interactions" hero>
      <CardTitle
        icon={
          <span className="grid size-8 place-items-center rounded-xl bg-[var(--accent-soft)]">
            <ShieldCheck
              className="size-4 text-[var(--accent)]"
              aria-hidden="true"
            />
          </span>
        }
      >
        Check a food
      </CardTitle>
      <p className="mt-1 text-sm leading-6 text-ink-soft">
        Type a dish or snap a photo. BiteWise compares it against the medications
        and allergies in your safety profile.
      </p>

      <p className="mt-3 flex items-start gap-2 rounded-2xl border border-line bg-surface-soft px-4 py-3 text-xs leading-5 text-ink-muted">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        AI-assisted informational guidance, not medical advice. Consult your
        doctor or pharmacist before changing medication or diet.
      </p>

      {profileIncomplete ? (
        <p className="mt-3 rounded-2xl border border-line bg-[var(--accent-soft)] px-4 py-3 text-sm leading-6 text-[var(--accent-ink)]">
          Your safety profile is empty, so this check is generic. Add your
          medications and allergies above for a result tailored to you.
        </p>
      ) : null}

      <div
        className="mt-4 inline-flex gap-1 rounded-2xl border border-line bg-surface-muted p-1"
        role="group"
        aria-label="Input mode"
      >
        {(
          [
            ["text", "Type it", Type],
            ["photo", "Photo", Camera],
          ] as const
        ).map(([value, label, Icon]) => {
          const active = mode === value;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={active}
              onClick={() => setMode(value)}
              className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold transition active:scale-95 ${
                active
                  ? "bg-surface text-ink shadow-soft"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>

      <form onSubmit={onSubmit} className="mt-4 space-y-3">
        {mode === "text" ? (
          <label className="block text-xs font-semibold text-ink-soft">
            Food or dish
            <input
              type="text"
              value={food}
              onChange={(event) => setFood(event.target.value)}
              maxLength={300}
              placeholder="e.g. Grapefruit salad"
              className="mt-1 min-h-11 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink shadow-sm transition placeholder:text-ink-muted/70 hover:border-line-strong focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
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
            <Button
              type="button"
              variant="secondary"
              onClick={() => fileInput.current?.click()}
            >
              <Camera className="size-4" aria-hidden="true" />
              {imageDataUrl ? "Retake photo" : "Take or choose a photo"}
            </Button>

            {imageDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- user photo from a data URL, not a remote asset
              <img
                src={imageDataUrl}
                alt="Selected food"
                className="mt-3 max-h-64 w-full rounded-2xl border border-line object-cover"
              />
            ) : (
              <p className="mt-3 flex items-center gap-2 rounded-2xl border border-dashed border-line-strong bg-surface-soft px-4 py-6 text-sm text-ink-muted">
                <ImageOff className="size-4" aria-hidden="true" />
                No photo yet. Photos are compressed on your device before
                upload.
              </p>
            )}
          </div>
        )}

        <Button type="submit" variant="accent" disabled={busy}>
          {busy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="size-4" aria-hidden="true" />
          )}
          {busy ? "Checking…" : "Check this food"}
        </Button>
      </form>

      {error ? (
        <p
          role="alert"
          className="status-danger animate-pop mt-4 rounded-2xl border px-4 py-3 text-sm font-medium"
        >
          {error}
        </p>
      ) : null}

      {sleeping ? (
        <div className="mt-5">
          <AiSleepingState reason={sleeping} onRetry={retry} />
        </div>
      ) : null}

      {result ? (
        <div className="mt-5 space-y-4" aria-live="polite">
          <div
            className={`rounded-2xl border p-4 ${RISK_PANEL[result.data.riskLevel]}`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <RiskBadge level={result.data.riskLevel} />
              {result.cached ? (
                <span className="rounded-full border border-line bg-surface/60 px-2 py-0.5 text-[11px] font-semibold text-ink-muted">
                  Cached
                </span>
              ) : null}
              <span className="text-xs font-semibold opacity-90">
                {result.foodName}
              </span>
            </div>

            <p className="mt-3 text-sm leading-6">{result.data.summary}</p>

            {result.ingredients.length > 0 ? (
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {result.ingredients.map((ingredient) => (
                  <li
                    key={ingredient}
                    className="rounded-full border border-current/20 bg-surface/50 px-2.5 py-0.5 text-[11px] font-medium"
                  >
                    {ingredient}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          {result.aiUnavailable ? (
            <p className="rounded-2xl border border-line bg-surface-soft px-4 py-3 text-xs leading-5 text-ink-muted">
              The AI explanation is unavailable right now. This result uses
              rule-based allergy and interaction checks only.
            </p>
          ) : null}

          {result.data.interactions.length > 0 ? (
            <ul className="space-y-2">
              {result.data.interactions.map((interaction, index) => (
                <motion.li
                  key={`${interaction.trigger}-${index}`}
                  initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.28,
                    delay: Math.min(index * 0.06, 0.4),
                  }}
                  className="rounded-2xl border border-line bg-surface-soft p-3.5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-ink">
                      {interaction.trigger}
                    </span>
                    <span className="text-xs text-ink-muted">
                      vs {interaction.medicationOrAllergy}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                        SEVERITY_CHIP[interaction.severity] ??
                        SEVERITY_CHIP.LOW
                      }`}
                    >
                      {interaction.severity}
                    </span>
                  </div>
                  <p className="mt-1 text-sm leading-6 text-ink-soft">
                    {interaction.reason}
                  </p>
                  {interaction.timingTip ? (
                    <p className="mt-1.5 flex items-start gap-1.5 text-xs font-semibold text-[var(--accent-ink)]">
                      <Sparkles
                        className="mt-0.5 size-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      {interaction.timingTip}
                    </p>
                  ) : null}
                </motion.li>
              ))}
            </ul>
          ) : (
            <p className="status-safe rounded-2xl border px-4 py-3 text-sm leading-6">
              No specific conflicts were identified for this profile. Stay
              cautious with portion size and preparation.
            </p>
          )}

          <p className="text-xs leading-5 text-ink-muted">
            AI-assisted informational guidance, not medical advice. Consult your
            doctor or pharmacist.
          </p>
        </div>
      ) : null}
    </Card>
  );
}
