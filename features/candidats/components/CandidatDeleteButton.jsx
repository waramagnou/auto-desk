"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { supprimerCandidat } from "@/features/candidats/actions/delete";

export default function CandidatDeleteButton({ candidatId }) {
  const [pending, setPending] = useState(false);

  function handleSubmit(event) {
    const confirmation = window.prompt(
      "ATTENTION — SUPPRESSION DÉFINITIVE\n\n" +
      "Le compte utilisateur, le dossier du candidat, sa fiche personnelle " +
      "et TOUT son historique seront supprimés : séances de conduite, " +
      "paiements, examens blancs, questions et réponses associées.\n\n" +
      "Cette opération est irréversible.\n\n" +
      "Pour confirmer, écris exactement : SUPPRIMER"
    );

    if (confirmation !== "SUPPRIMER") {
      event.preventDefault();
      return;
    }

    setPending(true);
  }

  return (
    <form action={supprimerCandidat} onSubmit={handleSubmit}>
      <input type="hidden" name="candidatId" value={candidatId} />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-5 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
      >
        <Trash2 size={17} />
        {pending ? "Suppression en cours..." : "Supprimer définitivement"}
      </button>
    </form>
  );
}
