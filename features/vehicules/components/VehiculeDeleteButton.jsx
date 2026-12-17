"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { supprimerVehicule } from "@/features/vehicules/actions/delete";

export default function VehiculeDeleteButton({ vehiculeId }) {
  const [pending, setPending] = useState(false);

  function handleSubmit(event) {
    const confirmation = window.prompt(
      "Suppression définitive du véhicule.\n\n" +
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
    <form action={supprimerVehicule} onSubmit={handleSubmit}>
      <input type="hidden" name="vehiculeId" value={vehiculeId} />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-5 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
      >
        <Trash2 size={17} />
        {pending ? "Suppression en cours..." : "Supprimer le véhicule"}
      </button>
    </form>
  );
}
