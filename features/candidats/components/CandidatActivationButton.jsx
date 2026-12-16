
"use client";

import { changerActivationCandidat } from "@/features/candidats/actions";
import { LockKeyhole, UnlockKeyhole } from "lucide-react";

export default function CandidatActivationButton({
  candidatId,
  isActive,
}) {
  const handleSubmit = (event) => {
    const message = isActive
      ? "Désactiver le compte de ce candidat ? Il ne pourra plus se connecter à AutoDesk."
      : "Réactiver le compte de ce candidat ? Il pourra de nouveau accéder à AutoDesk.";

    if (!window.confirm(message)) {
      event.preventDefault();
    }
  };

  return (
    <form
      action={changerActivationCandidat}
      onSubmit={handleSubmit}
    >
      <input type="hidden" name="candidatId" value={candidatId} />
      <input
        type="hidden"
        name="actif"
        value={isActive ? "false" : "true"}
      />

      <button
        type="submit"
        className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition ${
          isActive
            ? "border-red-200 bg-white text-red-600 hover:bg-red-50"
            : "border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50"
        }`}
      >
        {isActive ? (
          <>
            <LockKeyhole size={17} />
            Désactiver le compte
          </>
        ) : (
          <>
            <UnlockKeyhole size={17} />
            Réactiver le compte
          </>
        )}
      </button>
    </form>
  );
}
