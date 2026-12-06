"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { TagInput } from "@/components/profile/TagInput";
import { putJson } from "@/lib/client";
import type { ProfileSnapshot } from "@/lib/queries";

export function ProfileEditor({ profile }: { profile: ProfileSnapshot }) {
  const router = useRouter();
  const [medications, setMedications] = useState(profile.medications);
  const [allergies, setAllergies] = useState(profile.allergies);
  const [sensitivities, setSensitivities] = useState(profile.sensitivities);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await putJson("/api/profile", {
        medications,
        allergies,
        sensitivities,
      });
      setNotice(
        "Safety profile saved. Your checks now use the updated medications and allergies.",
      );
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <h2 className="flex items-center gap-2 font-semibold text-zinc-900">
        <ShieldCheck className="size-4 text-brand-600" aria-hidden="true" />
        Safety profile
      </h2>
      <p className="mt-1 text-sm text-zinc-600">
        Food checks compare what you eat against these entries. Everything is
        private to your account.
      </p>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </p>
      ) : null}
      {notice ? (
        <p
          role="status"
          className="mt-4 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800"
        >
          {notice}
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

      <button
        type="button"
        onClick={save}
        disabled={busy}
        className="mt-5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? "Saving…" : "Save safety profile"}
      </button>

      <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">
        AI-assisted informational guidance, not medical advice. Always consult
        your doctor or pharmacist before changing medication or diet.
      </p>
    </section>
  );
}
