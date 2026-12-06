"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Html5Qrcode as Html5QrcodeType } from "html5-qrcode";
import {
  AlertTriangle,
  Barcode,
  Camera,
  CheckCircle2,
  ImageOff,
  Loader2,
  Plus,
  ScanLine,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import { AiSleepingState } from "@/components/ai/AiSleepingState";
import type { AiSleepingReason } from "@/components/ai/AiSleepingState";
import { Gauge } from "@/components/ui/Gauge";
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

const READER_ID = "vitalplate-barcode-reader";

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
            className="size-24 shrink-0 rounded-xl border border-zinc-200 bg-white object-contain"
          />
        ) : (
          <div className="flex size-24 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-400">
            <ImageOff className="size-6" aria-hidden="true" />
          </div>
        )}
        <div className="min-w-0">
          <p className="font-semibold leading-6 text-zinc-900">{product.name}</p>
          {product.brand ? (
            <p className="text-sm text-zinc-500">{product.brand}</p>
          ) : null}
          <p className="mt-1 font-mono text-[11px] text-zinc-500">
            {product.barcode}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {product.nutriscore ? (
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600">
                Nutri-Score {product.nutriscore}
              </span>
            ) : null}
            {product.nova !== null ? (
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600">
                NOVA {product.nova}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-zinc-900">Ingredients</h3>
        {product.ingredientsText ? (
          <p className="mt-1 text-sm leading-6 text-zinc-600">
            {product.ingredientsText}
          </p>
        ) : (
          <p className="mt-1 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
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
              className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-medium text-rose-700"
            >
              Allergen: {allergen}
            </span>
          ))}
          {product.additives.map((additive) => (
            <span
              key={`additive-${additive}`}
              className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] text-zinc-600"
            >
              Additive: {additive}
            </span>
          ))}
        </div>
      ) : null}

      <div>
        <h3 className="text-sm font-semibold text-zinc-900">
          Nutrition per 100 g
        </h3>
        {nutrientRows.length === 0 ? (
          <p className="mt-1 text-sm text-zinc-500">
            Nutrition data isn&apos;t available for this product.
          </p>
        ) : (
          <table className="mt-1 w-full text-sm">
            <tbody className="divide-y divide-zinc-100">
              {nutrientRows.map((row) => (
                <tr key={row.key}>
                  <th className="py-1.5 text-left font-normal text-zinc-600">
                    {row.label}
                  </th>
                  <td className="py-1.5 text-right font-medium text-zinc-900">
                    {product.nutriments[row.key]} {row.unit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {product.nutrition.perServing ? (
          <p className="mt-2 text-xs text-zinc-500">
            Per serving{product.nutrition.servingLabel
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
    <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-rose-800">
        <ShieldAlert className="size-4" aria-hidden="true" />
        Alerts for your profile
      </h3>
      <ul className="mt-2 space-y-2">
        {alerts.map((alert, index) => (
          <li key={`${alert.ingredient}-${index}`} className="text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                {ALERT_LABEL[alert.type]}
              </span>
              <span className="font-semibold text-rose-900">
                {alert.ingredient}
              </span>
            </div>
            <p className="mt-0.5 leading-6 text-rose-800">{alert.reason}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ProsCons({
  pros,
  cons,
}: {
  pros: BarcodeAnalysis["pros"];
  cons: BarcodeAnalysis["cons"];
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
          <ThumbsUp className="size-4" aria-hidden="true" />
          Pros
        </h3>
        {pros.length === 0 ? (
          <p className="mt-2 text-sm text-emerald-800/80">
            No standout pros for this product.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {pros.map((item, index) => (
              <li key={`${item.title}-${index}`} className="text-sm">
                <p className="font-semibold text-emerald-900">{item.title}</p>
                <p className="leading-6 text-emerald-800">{item.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-amber-800">
          <ThumbsDown className="size-4" aria-hidden="true" />
          Cons
        </h3>
        {cons.length === 0 ? (
          <p className="mt-2 text-sm text-amber-800/80">
            Nothing notable to flag.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {cons.map((item, index) => (
              <li key={`${item.title}-${index}`} className="text-sm">
                <p className="font-semibold text-amber-900">{item.title}</p>
                <p className="leading-6 text-amber-800">{item.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function BarcodeScanner({
  profileIncomplete,
}: {
  profileIncomplete: boolean;
}) {
  const router = useRouter();
  const [view, setView] = useState<View>({ kind: "idle" });
  const [manualCode, setManualCode] = useState("");
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [logging, setLogging] = useState(false);
  const [logged, setLogged] = useState(false);
  const [logError, setLogError] = useState<string | null>(null);

  const scannerRef = useRef<Html5QrcodeType | null>(null);
  const lookupRef = useRef<(raw: string) => void>(() => {});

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
  // reaches the server bundle or the initial page load.
  useEffect(() => {
    if (!scanning) return;
    let cancelled = false;
    let handled = false;

    void (async () => {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;
        const instance = new Html5Qrcode(READER_ID);
        scannerRef.current = instance;
        await instance.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 150 } },
          (decoded: string) => {
            if (handled) return;
            handled = true;
            setScanning(false);
            const digits = digitsFromScan(decoded);
            if (!digits) {
              setScanError(
                "That code isn't a product barcode. Try the manual entry.",
              );
              return;
            }
            lookupRef.current(digits);
          },
          () => {
            // Per-frame decode misses are normal; ignore them.
          },
        );
      } catch {
        if (cancelled) return;
        setScanError(
          "Couldn't start the camera. Allow camera access (HTTPS or localhost), or type the barcode below.",
        );
        setScanning(false);
      }
    })();

    return () => {
      cancelled = true;
      const current = scannerRef.current;
      scannerRef.current = null;
      if (current) {
        current
          .stop()
          .catch(() => undefined)
          .finally(() => current.clear());
      }
    };
  }, [scanning]);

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
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <h2 className="font-semibold text-zinc-900">Scan a grocery barcode</h2>
      <p className="mt-1 text-sm leading-6 text-zinc-600">
        Point your camera at the barcode or type the digits. VitalPlate looks up
        the product, then scores it against your safety profile.
      </p>

      <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">
        AI-assisted informational guidance, not medical advice. Always read the
        packaging and consult your doctor or pharmacist about medication and
        allergy risks.
      </p>

      {profileIncomplete ? (
        <p className="mt-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800">
          Your safety profile is empty, so this score is generic. Add your
          medications and allergies in the Food check tab for a tailored result.
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        {scanning ? (
          <button
            type="button"
            onClick={() => setScanning(false)}
            className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800"
          >
            <X className="size-4" aria-hidden="true" />
            Stop camera
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setScanError(null);
              setScanning(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700"
          >
            <Camera className="size-4" aria-hidden="true" />
            Scan with camera
          </button>
        )}
      </div>

      {scanning ? (
        <div className="mt-3">
          <div
            id={READER_ID}
            className="mx-auto w-full max-w-sm overflow-hidden rounded-xl border border-zinc-200 bg-black"
          />
          <p className="mt-2 text-center text-xs text-zinc-500">
            Hold the barcode steady inside the frame.
          </p>
        </div>
      ) : null}

      <form
        className="mt-4 flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          void lookup(manualCode);
        }}
      >
        <label className="flex-1 text-xs font-medium text-zinc-600">
          Barcode digits
          <div className="relative mt-1">
            <Barcode
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400"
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
              className="w-full rounded-lg border border-zinc-300 bg-white py-2 pl-9 pr-3 text-sm text-zinc-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200"
            />
          </div>
        </label>
        <button
          type="submit"
          disabled={busy}
          className="mt-auto inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <ScanLine className="size-4" aria-hidden="true" />
          )}
          {busy ? "Looking up…" : "Look up"}
        </button>
      </form>

      {scanError ? (
        <p
          role="alert"
          className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {scanError}
        </p>
      ) : null}

      {view.kind === "not_found" ? (
        <div className="mt-5 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
          <p className="text-sm font-medium text-zinc-900">
            We couldn&apos;t find barcode {view.code} in Open Food Facts yet.
          </p>
          <p className="mt-1 text-sm leading-6 text-zinc-600">
            Try another product, or add it manually below. As a community
            database, some regional products are still missing.
          </p>
        </div>
      ) : null}

      {view.kind === "error" ? (
        <div className="mt-5 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
          <p className="text-sm font-medium text-zinc-900">
            We couldn&apos;t reach the product database.
          </p>
          <p className="mt-1 text-sm leading-6 text-zinc-600">
            Your barcode is saved in the box above. Check your connection and
            try again.
          </p>
          <button
            type="button"
            onClick={() => void lookup(view.code)}
            className="mt-3 inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-100"
          >
            <ScanLine className="size-4" aria-hidden="true" />
            Retry lookup
          </button>
        </div>
      ) : null}

      {view.kind === "sleeping" ? (
        <div className="mt-5">
          <AiSleepingState
            reason={view.reason}
            onRetry={() => void lookup(view.code)}
          >
            {view.product ? (
              <div className="rounded-2xl border border-zinc-200 bg-white p-5">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Product data (AI score unavailable)
                </p>
                <ProductData product={view.product} />
              </div>
            ) : null}
          </AiSleepingState>
        </div>
      ) : null}

      {view.kind === "ok" ? (
        <div className="mt-5 space-y-4" aria-live="polite">
          <Alerts alerts={view.result.analysis.alerts} />

          <div className="rounded-2xl border border-zinc-200 p-4">
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
              <Gauge
                score={view.result.analysis.riskScore}
                verdict={view.result.analysis.verdict}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold text-zinc-900">
                    {view.result.product.name}
                  </h3>
                  {view.result.cached ? (
                    <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600">
                      Cached
                    </span>
                  ) : null}
                </div>
                {view.result.product.brand ? (
                  <p className="text-sm text-zinc-500">
                    {view.result.product.brand}
                  </p>
                ) : null}
                <p className="mt-1 text-xs text-zinc-500">
                  Higher score = better fit for your profile.
                </p>

                <button
                  type="button"
                  onClick={() => void logToNutrition(view.result.product)}
                  disabled={logging || logged}
                  className="mt-3 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {logging ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : logged ? (
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                  ) : (
                    <Plus className="size-4" aria-hidden="true" />
                  )}
                  {logged ? "Logged to today" : "Log to today's nutrition"}
                </button>
                {logError ? (
                  <p className="mt-2 text-xs text-rose-700">{logError}</p>
                ) : null}
              </div>
            </div>
          </div>

          <ProsCons
            pros={view.result.analysis.pros}
            cons={view.result.analysis.cons}
          />

          <div className="rounded-2xl border border-zinc-200 p-4">
            <ProductData product={view.result.product} />
          </div>

          <p className="text-xs leading-5 text-zinc-500">
            AI-assisted informational guidance, not medical advice. Consult your
            doctor or pharmacist.
          </p>
        </div>
      ) : null}

      {view.kind === "idle" ? (
        <p className="mt-5 flex items-center gap-2 rounded-xl bg-zinc-50 px-4 py-6 text-sm text-zinc-500">
          <AlertTriangle className="size-4" aria-hidden="true" />
          Scan or enter a barcode to see alerts, pros, cons and a personalised
          score.
        </p>
      ) : null}
    </section>
  );
}
