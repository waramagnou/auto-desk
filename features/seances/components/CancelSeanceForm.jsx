"use client";

import { annulerSeance } from "@/features/seances/actions/update";

export default function CancelSeanceForm({ seanceId }) {
  return (
    <form action={annulerSeance} onSubmit={(event) => {
      if (!window.confirm("Confirmer l'annulation de cette séance ? Elle restera dans l'historique.")) {
        event.preventDefault();
      }
    }}>
      <input type="hidden" name="seanceId" value={seanceId} />
      <button type="submit" className="rounded-xl border border-red-200 px-5 py-3 text-sm font-semibold text-red-700 transition hover:bg-red-50">
        Annuler la séance
      </button>
    </form>
  );
}
