"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { supprimerMoniteur } from "@/features/moniteurs/actions/delete";

export default function MoniteurDeleteButton({ moniteurId }) {
  const [pending, setPending] = useState(false);

  function handleSubmit(event) {
    const confirmation = window.prompt(
      "Suppression définitive du moniteur.\n\n" +
      "Le compte, le dossier professionnel et la fiche personnelle seront supprimés.\n" +
      "Un moniteur ayant des séances enregistrées ne peut pas être supprimé.\n\n" +
      "Pour confirmer, écris exactement : SUPPRIMER"
    );

    if (confirmation !== "SUPPRIMER") {
      event.preventDefault();
      return;
    }

    setPending(true);
  }

  return (
    <form action={supprimerMoniteur} onSubmit={handleSubmit}>
      <input type="hidden" name="moniteurId" value={moniteurId} />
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
