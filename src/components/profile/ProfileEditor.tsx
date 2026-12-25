"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, ShieldCheck } from "lucide-react";
import { TagInput } from "@/components/profile/TagInput";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { friendlyError, putJson } from "@/lib/client";
import type { ProfileSnapshot } from "@/lib/queries";

export function ProfileEditor({ profile }: { profile: ProfileSnapshot }) {
  const router = useRouter();
  const toast = useToast();
  const [medications, setMedications] = useState(profile.medications);
  const [allergies, setAllergies] = useState(profile.allergies);
  const [sensitivities, setSensitivities] = useState(profile.sensitivities);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await putJson("/api/profile", {
        medications,
        allergies,
        sensitivities,
      });
      toast.show("Safety profile saved. Your checks just got sharper.");
      router.refresh();
    } catch (cause) {
      setError(friendlyError(cause, "Couldn't save your safety profile."));
    } finally {
      setBusy(false);
    }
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
        action={
          <span className="rounded-full bg-surface-muted px-2.5 py-1 text-[11px] font-semibold text-ink-muted">
            Private to you
          </span>
        }
      >
        Safety profile
      </CardTitle>
      <p className="mt-1 text-sm leading-6 text-ink-soft">
        Food checks compare what you eat against these entries. Everything stays
        private to your account.
      </p>

      {error ? (
        <p
          role="alert"
          className="status-danger animate-pop mt-4 rounded-2xl border px-4 py-3 text-sm font-medium"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-4 space-y-5">
        <TagInput
          id="medications"
          label="Medications"
          hint="Prescription, over-the-counter or supplements you take regularly."
          placeholder="e.g. Warfarin"
          values={medications}
          onChange={setMedications}
        />
        <TagInput
          id="allergies"
          label="Food allergies"
          hint="Ingredients that must always be flagged."
          placeholder="e.g. Peanuts"
          values={allergies}
          onChange={setAllergies}
        />
        <TagInput
          id="sensitivities"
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
        {busy ? "Saving…" : "Save safety profile"}
      </Button>

      <p className="mt-3 text-xs text-ink-muted">
        Want to update your name, height, weight or user mode?{" "}
        <Link
          href="/profile"
          className="font-semibold text-brand-700 underline decoration-brand-300 underline-offset-2 hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200"
        >
          Open Profile
        </Link>
      </p>

      <p className="mt-4 flex items-start gap-2 rounded-2xl border border-line bg-surface-soft px-4 py-3 text-xs leading-5 text-ink-muted">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        AI-assisted informational guidance, not medical advice. Talk to your
        doctor or pharmacist before changing medication or diet.
      </p>
    </Card>
  );
}
