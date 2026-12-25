"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type {
  CameraDevice,
  Html5Qrcode as Html5QrcodeType,
} from "html5-qrcode";
import {
  Barcode,
  Camera,
  CameraOff,
  CheckCircle2,
  ImageOff,
  Loader2,
  Plus,
  RotateCcw,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { AiSleepingState } from "@/components/ai/AiSleepingState";
import type { AiSleepingReason } from "@/components/ai/AiSleepingState";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Gauge } from "@/components/ui/Gauge";
import { ProsCons } from "@/components/ui/ProsCons";
import { useToast } from "@/components/ui/Toast";
import { postJson } from "@/lib/client";
import type {
  BarcodeAnalysis,
  BarcodeProduct,
  BarcodeResponse,
} from "@/lib/schemas";

type OkResult = Extract<BarcodeResponse, { status: "ok" }>;

type View =
  | { kind: "idle" }
  | { kind: "loading"; code: string }
  | { kind: "ok"; result: OkResult }
  | {
      kind: "sleeping";
      reason: AiSleepingReason;
      product: BarcodeProduct | null;
      code: string;
    }
  | { kind: "not_found"; code: string }
  | { kind: "error"; code: string };

const READER_ID = "bitewise-barcode-reader";

const NUTRIENT_ROWS: Array<{ key: string; label: string; unit: string }> = [
  { key: "energy-kcal_100g", label: "Energy", unit: "kcal" },
  { key: "fat_100g", label: "Fat", unit: "g" },
  { key: "saturated-fat_100g", label: "Saturated fat", unit: "g" },
  { key: "carbohydrates_100g", label: "Carbohydrates", unit: "g" },
  { key: "sugars_100g", label: "Sugars", unit: "g" },
  { key: "fiber_100g", label: "Fiber", unit: "g" },
  { key: "proteins_100g", label: "Protein", unit: "g" },
  { key: "salt_100g", label: "Salt", unit: "g" },
  { key: "sodium_100g", label: "Sodium", unit: "g" },
];

const ALERT_LABEL: Record<BarcodeAnalysis["alerts"][number]["type"], string> = {
  ALLERGY: "Allergy",
  MEDICATION: "Medication",
  SENSITIVITY: "Sensitivity",
};

function normalizeCode(raw: string): string | null {
  const compact = raw.replace(/\s+/g, "");
  return /^\d{8,14}$/.test(compact) ? compact : null;
}

/** Barcodes are digits only; scan results may include stray characters. */
function digitsFromScan(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  return normalizeCode(digits);
}

/** Prefer a saved choice, then a rear-facing camera, then the last device. */
function chooseCamera(
  cameras: CameraDevice[],
  preferredId: string,
): CameraDevice | null {
  if (cameras.length === 0) return null;
  const saved = cameras.find((camera) => camera.id === preferredId);
  if (saved) return saved;
  const rear = cameras.find((camera) =>
    /back|rear|environment|facing back/i.test(camera.label),
  );
  if (rear) return rear;
  return cameras.length > 1 ? cameras[cameras.length - 1] : cameras[0];
}

function describeCameraFailure(cause: unknown): string {
  const name = cause instanceof Error ? cause.name : "";
  const detail = `${name} ${
    cause instanceof Error ? cause.message : String(cause ?? "")
  }`.toLowerCase();
  if (/notallowed|permission|denied/.test(detail)) {
    return "Camera permission is blocked. Allow camera access for this site in your browser settings, then tap Retry. You can type the barcode below meanwhile.";
  }
  if (/notfound|no camera|devicesnotfound/.test(detail)) {
    return "No camera was found on this device. Type the barcode below instead.";
  }
  if (/notreadable|in use|could not start|trackstart|concurrent/.test(detail)) {
    return "Your camera is busy in another app or tab. Close it, then tap Retry — or type the barcode below.";
  }
  return "Couldn't start the camera. Allow camera access (HTTPS or localhost) and check that no other app is using it, then tap Retry — or type the barcode below.";
}

function ProductData({ product }: { product: BarcodeProduct }) {
  const nutrientRows = NUTRIENT_ROWS.filter(
    (row) => product.nutriments[row.key] !== undefined,
  );

  return (
    <div className="space-y-4">
      <div className="flex gap-4">
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- Open Food Facts CDN, not a configured Next image source
          <img
            src={product.imageUrl}
            alt={product.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="size-24 shrink-0 rounded-2xl border border-line bg-surface object-contain"
          />
        ) : (
          <div className="flex size-24 shrink-0 items-center justify-center rounded-2xl border border-line bg-surface-muted text-ink-muted">
            <ImageOff className="size-6" aria-hidden="true" />
          </div>
        )}
        <div className="min-w-0">
          <p className="font-display text-base font-bold leading-6 text-ink">
            {product.name}
          </p>
          {product.brand ? (
            <p className="text-sm text-ink-muted">{product.brand}</p>
          ) : null}
          <p className="mt-1 font-mono text-[11px] text-ink-muted">
            {product.barcode}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {product.nutriscore ? (
              <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-semibold text-ink-soft">
                Nutri-Score {product.nutriscore}
              </span>
            ) : null}
            {product.nova !== null ? (
              <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-semibold text-ink-soft">
                NOVA {product.nova}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-bold text-ink">Ingredients</h3>
        {product.ingredientsText ? (
          <p className="mt-1 text-sm leading-6 text-ink-soft">
            {product.ingredientsText}
          </p>
        ) : (
          <p className="status-caution mt-1 rounded-xl border px-3 py-2 text-sm">
            This product does not list ingredients, so the risk score is less
            certain. Check the package before relying on it.
          </p>
        )}
      </div>

      {product.allergens.length > 0 || product.additives.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {product.allergens.map((allergen) => (
            <span
              key={`allergen-${allergen}`}
              className="status-danger rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
            >
              Allergen: {allergen}
            </span>
          ))}
          {product.additives.map((additive) => (
            <span
              key={`additive-${additive}`}
              className="rounded-full border border-line bg-surface-muted px-2.5 py-0.5 text-[11px] text-ink-soft"
            >
              Additive: {additive}
            </span>
          ))}
        </div>
      ) : null}

      <div>
        <h3 className="text-sm font-bold text-ink">Nutrition per 100 g</h3>
        {nutrientRows.length === 0 ? (
          <p className="mt-1 text-sm text-ink-muted">
            Nutrition data isn&apos;t available for this product.
          </p>
        ) : (
          <table className="mt-1 w-full text-sm">
            <tbody className="divide-y divide-line">
              {nutrientRows.map((row) => (
                <tr key={row.key}>
                  <th className="py-1.5 text-left font-normal text-ink-soft">
                    {row.label}
                  </th>
                  <td className="py-1.5 text-right font-semibold text-ink">
                    {product.nutriments[row.key]} {row.unit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {product.nutrition.perServing ? (
          <p className="mt-2 text-xs text-ink-muted">
            Per serving
            {product.nutrition.servingLabel
              ? ` (${product.nutrition.servingLabel})`
              : ""}
            : {product.nutrition.perServing.calories} kcal ·{" "}
            {product.nutrition.perServing.protein} g protein ·{" "}
            {product.nutrition.perServing.carbs} g carbs ·{" "}
            {product.nutrition.perServing.fat} g fat
          </p>
        ) : null}
      </div>
    </div>
  );
}

function Alerts({ alerts }: { alerts: BarcodeAnalysis["alerts"] }) {
  if (alerts.length === 0) return null;
  return (
    <div className="status-danger rounded-2xl border p-4">
      <h3 className="flex items-center gap-2 font-display text-sm font-bold">
        <ShieldAlert className="size-4" aria-hidden="true" />
        Alerts for your profile
      </h3>
      <ul className="mt-2 space-y-2">
        {alerts.map((alert, index) => (
          <li key={`${alert.ingredient}-${index}`} className="text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-current/30 bg-surface/50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                {ALERT_LABEL[alert.type]}
              </span>
              <span className="font-bold">{alert.ingredient}</span>
            </div>
            <p className="mt-0.5 leading-6">{alert.reason}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function BarcodeScanner({
  profileIncomplete,
}: {
  profileIncomplete: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [view, setView] = useState<View>({ kind: "idle" });
  const [manualCode, setManualCode] = useState("");
  const [scanError, setScanError] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [cameraId, setCameraId] = useState("");
  const [readerId, setReaderId] = useState(READER_ID);
  const [logging, setLogging] = useState(false);
  const [logged, setLogged] = useState(false);
  const [logError, setLogError] = useState<string | null>(null);

  const readerSeq = useRef(0);
  const cameraIdRef = useRef("");
  const stopChainRef = useRef<Promise<void>>(Promise.resolve());
  const lookupRef = useRef<(raw: string) => void>(() => {});

  const freshReaderId = useCallback(() => {
    readerSeq.current += 1;
    return `${READER_ID}-${readerSeq.current}`;
  }, []);

  const stopCamera = useCallback(() => {
    setScanning(false);
    setCameraStarting(false);
  }, []);

  const startCamera = useCallback(() => {
    setReaderId(freshReaderId());
    setScanError(null);
    setCameraError(null);
    setCameraStarting(true);
    setScanning(true);
  }, [freshReaderId]);

  const lookup = useCallback(async (raw: string) => {
    const code = normalizeCode(raw);
    if (!code) {
      setScanError("Enter an 8–14 digit barcode. Spaces and dashes are fine.");
      return;
    }
    setScanError(null);
    setLogError(null);
    setLogged(false);
    setView({ kind: "loading", code });

    try {
      const response = await fetch(`/api/barcode/${code}`);
      const data = (await response.json().catch(() => null)) as
        | BarcodeResponse
        | { error?: string }
        | null;

      if (!response.ok || !data || !("status" in data)) {
        setView({ kind: "error", code });
        return;
      }

      switch (data.status) {
        case "ok":
          setView({ kind: "ok", result: data });
          break;
        case "not_found":
          setView({ kind: "not_found", code });
          break;
        case "error":
          setView({ kind: "error", code });
          break;
        case "sleeping":
          setView({
            kind: "sleeping",
            reason: data.reason,
            product: data.product,
            code,
          });
          break;
      }
    } catch {
      setView({ kind: "error", code });
    }
  }, []);

  useEffect(() => {
    lookupRef.current = lookup;
  }, [lookup]);

  // Start/stop html5-qrcode. The library is imported dynamically so it never
  // reaches the server bundle or the initial page load. The effect restarts
  // when the camera changes or the user retries; cleanup stops every track.
  useEffect(() => {
    if (!scanning) return;
    let cancelled = false;
    let handled = false;
    let instance: Html5QrcodeType | null = null;
    // `cameraStarting` is toggled by the event handlers that start/stop the
    // stream; this effect only drives the external camera API.

    // Serialize shutdowns so a new stream starts after the previous camera
    // has actually been released. Each attempt also gets its own reader node.
    const queueStop = (reader: Html5QrcodeType) => {
      const shutdown = (async () => {
        try {
          if (reader.isScanning) {
            await reader.stop().catch(() => undefined);
          }
        } catch {
          // Stopping an already-stopped reader is harmless.
        }
        try {
          reader.clear();
        } catch {
          // Element may already be gone after navigation.
        }
      })();
      stopChainRef.current = stopChainRef.current.then(
        () => shutdown,
        () => shutdown,
      );
    };

    const fail = (message: string) => {
      if (cancelled) return;
      setCameraError(message);
      setCameraStarting(false);
      setScanning(false);
    };

    void (async () => {
      if (typeof window !== "undefined") {
        if (!window.isSecureContext) {
          fail(
            "Camera access needs a secure connection (HTTPS or localhost). You can still type the barcode below.",
          );
          return;
        }
        if (!navigator.mediaDevices?.getUserMedia) {
          fail(
            "This browser doesn't expose a camera here. Type the barcode below instead.",
          );
          return;
        }
      }

      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;
        await stopChainRef.current;
        if (cancelled) return;

        let available: CameraDevice[] = [];
        try {
          available = await Html5Qrcode.getCameras();
        } catch (cause) {
          fail(describeCameraFailure(cause));
          return;
        }
        if (cancelled) return;

        setCameras(available);
        if (available.length === 0) {
          fail("No camera was found on this device. Type the barcode below instead.");
          return;
        }

        const chosen = chooseCamera(available, cameraIdRef.current);
        if (!chosen) {
          fail("No camera was found on this device. Type the barcode below instead.");
          return;
        }
        if (cameraIdRef.current !== chosen.id) {
          cameraIdRef.current = chosen.id;
          setCameraId(chosen.id);
        }

        const reader = new Html5Qrcode(readerId, { verbose: false });
        instance = reader;

        try {
          await reader.start(
            { deviceId: { exact: chosen.id } },
            { fps: 10, qrbox: { width: 250, height: 150 } },
            (decoded: string) => {
              if (handled || cancelled) return;
              handled = true;
              stopCamera();
              const digits = digitsFromScan(decoded);
              if (!digits) {
                setScanError(
                  "That code isn't a product barcode. Try manual entry below.",
                );
                return;
              }
              lookupRef.current(digits);
            },
            () => {
              // Per-frame decode misses are normal; ignore them.
            },
          );
        } catch (cause) {
          if (cancelled) {
            queueStop(reader);
            return;
          }
          try {
            reader.clear();
          } catch {
            // Reader element may not have been created yet.
          }
          if (instance === reader) instance = null;
          fail(describeCameraFailure(cause));
          return;
        }

        if (cancelled) {
          queueStop(reader);
          return;
        }
        setCameraStarting(false);
      } catch {
        fail(
          "Couldn't load the camera scanner. Check your connection, retry, or type the barcode below.",
        );
      }
    })();

    return () => {
      cancelled = true;
      if (instance) {
        queueStop(instance);
        instance = null;
      }
    };
  }, [scanning, readerId, stopCamera]);

  // Free the camera when the installed app is backgrounded or the tab is hidden.
  useEffect(() => {
    function onVisibilityChange() {
      if (document.visibilityState === "hidden") {
        stopCamera();
      }
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [stopCamera]);

  async function logToNutrition(product: BarcodeProduct) {
    const perServing = product.nutrition.perServing;
    const macros = perServing ?? product.nutrition.per100g;
    const amount = perServing
      ? (product.nutrition.servingLabel ?? "1 serving")
      : "100 g";

    setLogging(true);
    setLogError(null);
    try {
      await postJson("/api/nutrition", {
        action: "log_scan",
        meal: {
          name: `${product.name} (${amount})`.slice(0, 120),
          calories: macros.calories,
          protein: macros.protein,
          carbs: macros.carbs,
          fat: macros.fat,
        },
      });
      setLogged(true);
      toast.show("Added to today's nutrition.");
      router.refresh();
    } catch (error) {
      setLogError(
        error instanceof Error ? error.message : "Couldn't log this product.",
      );
    } finally {
      setLogging(false);
    }
  }

  const busy = view.kind === "loading";

  return (
    <Card accent="scanner" hero>
      <CardTitle
        icon={
          <span className="grid size-8 place-items-center rounded-xl bg-[var(--accent-soft)]">
            <Barcode
              className="size-4 text-[var(--accent)]"
              aria-hidden="true"
            />
          </span>
        }
      >
        Scan a grocery barcode
      </CardTitle>
      <p className="mt-1 text-sm leading-6 text-ink-soft">
        Point your camera at the barcode or type the digits. BiteWise looks up
        the product, then scores it against your safety profile.
      </p>

      <p className="mt-3 flex items-start gap-2 rounded-2xl border border-line bg-surface-soft px-4 py-3 text-xs leading-5 text-ink-muted">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        AI-assisted informational guidance, not medical advice. Always read the
        packaging and consult your doctor or pharmacist about medication and
        allergy risks.
      </p>

      {profileIncomplete ? (
        <p className="mt-3 rounded-2xl border border-line bg-[var(--accent-soft)] px-4 py-3 text-sm leading-6 text-[var(--accent-ink)]">
          Your safety profile is empty, so this score is generic. Add your
          medications and allergies in the Food check tab for a tailored result.
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {scanning ? (
          <Button type="button" variant="secondary" onClick={stopCamera}>
            <X className="size-4" aria-hidden="true" />
            Stop camera
          </Button>
        ) : (
          <Button type="button" variant="accent" onClick={startCamera}>
            <Camera className="size-4" aria-hidden="true" />
            {cameraError ? "Try camera again" : "Scan with camera"}
          </Button>
        )}

        {scanning && cameras.length > 1 ? (
          <label className="flex min-w-0 flex-1 items-center gap-2 text-xs font-semibold text-ink-soft sm:flex-none">
            <span className="shrink-0">Camera</span>
            <select
              value={cameraId}
              disabled={cameraStarting}
              onChange={(event) => {
                const nextId = event.target.value;
                cameraIdRef.current = nextId;
                setCameraId(nextId);
                setCameraError(null);
                setCameraStarting(true);
                setReaderId(freshReaderId());
              }}
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-2.5 text-sm font-medium text-ink shadow-sm disabled:opacity-60 sm:max-w-56"
            >
              {cameras.map((camera, index) => (
                <option key={camera.id} value={camera.id}>
                  {camera.label || `Camera ${index + 1}`}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      {cameraError ? (
        <div
          role="alert"
          className="status-danger animate-pop mt-3 rounded-2xl border p-4"
        >
          <p className="flex items-start gap-2 text-sm font-medium leading-6">
            <CameraOff className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {cameraError}
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="mt-3"
            onClick={startCamera}
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Retry camera
          </Button>
        </div>
      ) : null}

      {scanning ? (
        <div className="mt-3">
          <div
            key={readerId}
            id={readerId}
            className="mx-auto w-full max-w-sm overflow-hidden rounded-2xl border border-line bg-black"
          />
          <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-xs text-ink-muted">
            {cameraStarting ? (
              <>
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                Starting camera… allow access if your browser asks.
              </>
            ) : (
              "Hold the barcode steady inside the frame."
            )}
          </p>
        </div>
      ) : null}

      <form
        className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          void lookup(manualCode);
        }}
      >
        <label className="flex-1 text-xs font-semibold text-ink-soft">
          Barcode digits
          <div className="relative mt-1">
            <Barcode
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={manualCode}
              onChange={(event) => setManualCode(event.target.value)}
              maxLength={20}
              placeholder="e.g. 3017620422003"
              className="min-h-11 w-full rounded-xl border border-line bg-surface py-2.5 pl-9 pr-3 text-sm text-ink shadow-sm transition placeholder:text-ink-muted/70 hover:border-line-strong focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
            />
          </div>
        </label>
        <Button type="submit" variant="secondary" disabled={busy}>
          {busy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <ScanLine className="size-4" aria-hidden="true" />
          )}
          {busy ? "Looking up…" : "Look up"}
        </Button>
      </form>

      {scanError ? (
        <p
          role="alert"
          className="status-danger animate-pop mt-3 rounded-2xl border px-4 py-3 text-sm font-medium"
        >
          {scanError}
        </p>
      ) : null}

      {view.kind === "not_found" ? (
        <div className="mt-5 rounded-2xl border border-line bg-surface-soft p-4">
          <p className="text-sm font-bold text-ink">
            We couldn&apos;t find barcode {view.code} in Open Food Facts yet.
          </p>
          <p className="mt-1 text-sm leading-6 text-ink-soft">
            Try another product. As a community database, some regional products
            are still missing.
          </p>
        </div>
      ) : null}

      {view.kind === "error" ? (
        <div className="mt-5 rounded-2xl border border-line bg-surface-soft p-4">
          <p className="text-sm font-bold text-ink">
            We couldn&apos;t reach the product database.
          </p>
          <p className="mt-1 text-sm leading-6 text-ink-soft">
            Your barcode is saved in the box above. Check your connection and try
            again.
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="mt-3"
            onClick={() => void lookup(view.code)}
          >
            <ScanLine className="size-4" aria-hidden="true" />
            Retry lookup
          </Button>
        </div>
      ) : null}

      {view.kind === "sleeping" ? (
        <div className="mt-5">
          <AiSleepingState
            reason={view.reason}
            onRetry={() => void lookup(view.code)}
          >
            {view.product ? (
              <Card className="bg-surface">
                <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted">
                  Product data (AI score unavailable)
                </p>
                <ProductData product={view.product} />
              </Card>
            ) : null}
          </AiSleepingState>
        </div>
      ) : null}

      {view.kind === "ok" ? (
        <div className="mt-5 space-y-4" aria-live="polite">
          <Alerts alerts={view.result.analysis.alerts} />

          <div className="rounded-2xl border border-line bg-surface-soft p-4">
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
              <Gauge
                score={view.result.analysis.riskScore}
                verdict={view.result.analysis.verdict}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-base font-bold text-ink">
                    {view.result.product.name}
                  </h3>
                  {view.result.cached ? (
                    <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink-muted">
                      Cached
                    </span>
                  ) : null}
                </div>
                {view.result.product.brand ? (
                  <p className="text-sm text-ink-muted">
                    {view.result.product.brand}
                  </p>
                ) : null}
                <p className="mt-1 text-xs text-ink-muted">
                  Higher score = better fit for your profile.
                </p>

                {view.result.aiUnavailable ? (
                  <p className="mt-2 rounded-xl border border-line bg-surface px-3 py-2 text-xs leading-5 text-ink-muted">
                    The AI explanation is unavailable right now. This result
                    uses rule-based allergy and interaction checks only.
                  </p>
                ) : null}

                <Button
                  type="button"
                  variant="accent"
                  className="mt-3"
                  onClick={() => void logToNutrition(view.result.product)}
                  disabled={logging || logged}
                >
                  {logging ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : logged ? (
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                  ) : (
                    <Plus className="size-4" aria-hidden="true" />
                  )}
                  {logged ? "Logged to today" : "Log to today's nutrition"}
                </Button>
                {logError ? (
                  <p className="mt-2 text-xs font-medium text-danger-ink">
                    {logError}
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          <ProsCons
            pros={view.result.analysis.pros}
            cons={view.result.analysis.cons}
          />

          <div className="rounded-2xl border border-line bg-surface p-4">
            <ProductData product={view.result.product} />
          </div>

          <p className="text-xs leading-5 text-ink-muted">
            AI-assisted informational guidance, not medical advice. Consult your
            doctor or pharmacist.
          </p>
        </div>
      ) : null}

      {view.kind === "idle" ? (
        <EmptyState
          emoji="📷"
          title="Ready when you are"
          description="Scan or enter a barcode to see alerts, pros, cons and a personalised score."
          className="mt-5"
        />
      ) : null}
    </Card>
  );
}
