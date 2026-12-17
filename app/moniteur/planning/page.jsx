import Link from "next/link";
import { ArrowLeft, CalendarDays } from "lucide-react";
import { requireRole } from "@/features/auth/server";
import { formatDate } from "@/lib/utils/formatters";
import StatusBadge from "@/components/ui/StatusBadge";

const statutPresentation = {
  planifiee: ["Planifiée", "blue"],
  en_cours: ["En cours", "amber"],
  terminee: ["Terminée", "green"],
  annulee: ["Annulée", "red"],
  absence: ["Absence", "orange"],
};

export default async function MoniteurPlanningPage() {
  const { profile, admin } = await requireRole("moniteur");

  const { data: moniteur, error: moniteurError } = await admin
    .from("moniteurs")
    .select("id")
    .eq("personne_id", profile.personne_id)
    .maybeSingle();

  if (moniteurError) {
    console.error(moniteurError);
    throw new Error("Impossible de retrouver le dossier du moniteur.");
  }

  let seances = [];

  if (moniteur) {
    const { data, error } = await admin
      .from("seances_conduite")
      .select("id, date_heure_debut, date_heure_fin, statut")
      .eq("moniteur_id", moniteur.id)
      .order("date_heure_debut", { ascending: true })
      .limit(200);

    if (error) {
      console.error("Planning moniteur :", error);
      throw new Error("Impossible de charger le planning.");
    }

    seances = data || [];
  }

  return (
    <div className="space-y-7">
      <section>
        <Link href="/moniteur" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#1D4ED8]">
          <ArrowLeft size={17} />
          Retour au tableau de bord
        </Link>
        <p className="mt-6 text-xs font-bold uppercase tracking-[0.15em] text-[#0F766E]">
          Organisation
        </p>
        <h1 className="mt-2 text-2xl font-bold text-[#101B35] sm:text-3xl">
          Mon planning
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Liste des séances de conduite qui te sont attribuées.
        </p>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-5">
          <h2 className="font-bold text-[#101B35]">Séances de conduite</h2>
          <p className="mt-1 text-xs text-slate-400">
            {seances.length.toLocaleString("fr-FR")} séance(s) affichée(s).
          </p>
        </div>

        {seances.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-50 text-slate-400">
              <CalendarDays size={25} />
            </div>
            <h3 className="mt-4 font-semibold text-[#101B35]">Aucune séance attribuée</h3>
            <p className="mt-2 text-sm text-slate-500">
              Les séances programmées par le Gérant apparaîtront ici.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left">
              <thead className="bg-slate-50">
                <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-4">Date</th>
                  <th className="px-4 py-4">Début</th>
                  <th className="px-4 py-4">Fin</th>
                  <th className="px-5 py-4">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {seances.map((seance) => {
                  const [label, tone] = statutPresentation[seance.statut] || [seance.statut, "slate"];
                  return (
                    <tr key={seance.id}>
                      <td className="px-5 py-4 text-sm font-medium text-[#101B35]">
                        {seance.date_heure_debut
                          ? new Date(seance.date_heure_debut).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })
                          : formatDate(null)}
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-600">
                        {seance.date_heure_debut
                          ? new Date(seance.date_heure_debut).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
                          : "—"}
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-600">
                        {seance.date_heure_fin
                          ? new Date(seance.date_heure_fin).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
                          : "—"}
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge tone={tone}>{label}</StatusBadge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
