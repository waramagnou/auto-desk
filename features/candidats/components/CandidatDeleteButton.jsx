
"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { supprimerCandidat } from "@/features/candidats/actions/delete";

export default function CandidatDeleteButton({ candidatId }) {
  const [confirmation, setConfirmation] = useState("");

  const handleSubmit = (event) => {
    const saisie = window.prompt(
      "ATTENTION : cette opération est définitive.\n\n" +
      "Le compte et le dossier du candidat seront supprimés.\n" +
      "Les dossiers ayant un historique ne pourront pas être supprimés.\n\n" +
      "Pour confirmer, écris exactement : SUPPRIMER"
    );

    if (saisie !== "SUPPRIMER") {
      event.preventDefault();
      return;
    }

    setConfirmation("Suppression en cours...");
  };

  return (
    <form action={supprimerCandidat} onSubmit={handleSubmit}>
      <input
        type="hidden"
        name="candidatId"
        value={candidatId}
      />

      <button
        type="submit"
        disabled={Boolean(confirmation)}
        className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-5 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
      >
        <Trash2 size={17} />
        {confirmation || "Supprimer définitivement"}
      </button>
    </form>
  );
}
