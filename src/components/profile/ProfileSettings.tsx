"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ShieldCheck, UserRound } from "lucide-react";
import { TagInput } from "@/components/profile/TagInput";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { friendlyError, putJson } from "@/lib/client";
import type { ProfileSnapshot } from "@/lib/queries";

const inputClass =
  "mt-1 min-h-11 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink shadow-sm transition placeholder:text-ink-muted/70 hover:border-line-strong focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25";

type ProfileSettingsProps = {
  name: string | null;
  email: string | null;
  profile: ProfileSnapshot;
};

export function ProfileSettings({ name: initialName, email, profile }: ProfileSettingsProps) {
  const router = useRouter();
  const toast = useToast();

  const [name, setName] = useState(initialName ?? "");
  const [heightCm, setHeightCm] = useState(
    profile.heightCm !== null ? String(profile.heightCm) : "",
  );
  const [weightKg, setWeightKg] = useState(
    profile.weightKg !== null ? String(profile.weightKg) : "",
  );
  const [medications, setMedications] = useState(profile.medications);
  const [allergies, setAllergies] = useState(profile.allergies);
  const [sensitivities, setSensitivities] = useState(profile.sensitivities);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (busy) return;
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Name cannot be empty.");
      return;
    }

    let parsedHeight: number | null = null;
    if (heightCm.trim() !== "") {
      parsedHeight = Number(heightCm);
      if (!Number.isFinite(parsedHeight) || parsedHeight < 50 || parsedHeight > 260) {
        setError("Height must be between 50 and 260 cm.");
        return;
      }
    }

    let parsedWeight: number | null = null;
    if (weightKg.trim() !== "") {
      parsedWeight = Number(weightKg);
      if (!Number.isFinite(parsedWeight) || parsedWeight < 20 || parsedWeight > 400) {
        setError("Weight must be between 20 and 400 kg.");
        return;
      }
    }

    setBusy(true);
    try {
      await putJson("/api/profile", {
        name: trimmedName,
        heightCm: parsedHeight,
        weightKg: parsedWeight,
        medications,
        allergies,
        sensitivities,
      });
      toast.show("Profile saved. Your checks are now in sync.");
      router.refresh();
    } catch (cause) {
      setError(friendlyError(cause, "Couldn't save your profile. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card accent="interactions" hero>
      <CardTitle
        icon={
          <span className="grid size-8 place-items-center rounded-xl bg-[var(--accent-soft)]">
            <UserRound className="size-4 text-[var(--accent)]" aria-hidden="true" />
          </span>
        }
      >
        Personal details
      </CardTitle>
      <p className="mt-1 text-sm leading-6 text-ink-soft">
        Update your name, body measurements and safety profile. Everything is
        scoped to your account.
      </p>

      {error ? (
        <p
          role="alert"
          className="status-danger animate-pop mt-4 rounded-2xl border px-4 py-3 text-sm font-medium"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-4 space-y-4">
        <label className="block text-xs font-semibold text-ink-soft">
          Display name
          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={80}
            autoComplete="name"
            placeholder="Your name"
            disabled={busy}
            className={inputClass}
          />
        </label>

        {email ? (
          <div>
            <p className="text-xs font-semibold text-ink-soft">Email</p>
            <p className="mt-1 flex min-h-11 items-center rounded-xl border border-line bg-surface-muted px-3 text-sm text-ink-soft">
              {email}
            </p>
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-ink-soft">
            Height (cm)
            <input
              type="number"
              inputMode="decimal"
              min="50"
              max="260"
              step="0.1"
              value={heightCm}
              onChange={(event) => setHeightCm(event.target.value)}
              placeholder="e.g. 172"
              disabled={busy}
              className={inputClass}
            />
          </label>
          <label className="block text-xs font-semibold text-ink-soft">
            Weight (kg)
            <input
              type="number"
              inputMode="decimal"
              min="20"
              max="400"
              step="0.1"
              value={weightKg}
              onChange={(event) => setWeightKg(event.target.value)}
              placeholder="e.g. 68"
              disabled={busy}
              className={inputClass}
            />
            <span className="mt-1 block text-[11px] font-normal text-ink-muted">
              Saving a new weight also adds a point to your weight trend.
            </span>
          </label>
        </div>

        <div className="border-t border-line pt-4">
          <TagInput
            id="profile-medications"
            label="Medications"
            hint="Prescription, over-the-counter or supplements you take regularly."
            placeholder="e.g. Warfarin"
            values={medications}
            onChange={setMedications}
          />
        </div>
        <TagInput
          id="profile-allergies"
          label="Food allergies"
          hint="Ingredients that must always be flagged."
          placeholder="e.g. Peanuts"
          values={allergies}
          onChange={setAllergies}
        />
        <TagInput
          id="profile-sensitivities"
          label="Other sensitivities"
          hint="Intolerances or foods you react to, e.g. lactose or caffeine."
          placeholder="e.g. Lactose"
          values={sensitivities}
          onChange={setSensitivities}
        />
      </div>

      <Button
        type="button"
        variant="accent"
        onClick={() => void save()}
        disabled={busy}
        aria-busy={busy || undefined}
        className="mt-5"
      >
        {busy ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : null}
        {busy ? "Saving…" : "Save profile"}
      </Button>

      <p className="mt-4 flex items-start gap-2 rounded-2xl border border-line bg-surface-soft px-4 py-3 text-xs leading-5 text-ink-muted">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        AI-assisted informational guidance, not medical advice. Talk to your
        doctor or pharmacist before changing medication or diet.
      </p>
    </Card>
  );
}
