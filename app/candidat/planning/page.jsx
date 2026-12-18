import Link from "next/link";
import { ArrowLeft, CalendarDays } from "lucide-react";
import { requireCandidatPedagogie } from "@/features/pedagogie/server";
import { enrichirSeances } from "@/features/seances/queries";
import { SEANCE_STATUSES } from "@/features/seances/constants";
import StatusBadge from "@/components/ui/StatusBadge";

export const metadata = { title: "Mon planning de conduite" };

function dateEtHeure(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Lome", dateStyle: "full", timeStyle: "short" }).format(new Date(value));
}

export default async function CandidatPlanningPage() {
  const { admin, candidat } = await requireCandidatPedagogie();
  const { data, error } = await admin
    .from("seances_conduite")
    .select("id, candidat_id, moniteur_id, vehicule_id, date_heure_debut, duree_prevue_minutes, duree_reelle_minutes, statut, observations")
    .eq("candidat_id", candidat.id)
    .order("date_heure_debut", { ascending: false })
    .limit(300);

  if (error) {
    console.error("Planning candidat :", error);
    throw new Error("Impossible de charger le planning de conduite.");
  }

  const seances = await enrichirSeances(admin, data || []);
  return (
    <div className="space-y-7">
      <section>
        <Link href="/candidat" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-blue-700"><ArrowLeft size={16} />Retour à mon espace</Link>
        <div className="mt-6 flex items-start gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><CalendarDays size={21} /></span><div><p className="text-xs font-bold uppercase tracking-[0.15em] text-teal-700">Suivi de formation</p><h1 className="mt-1 text-2xl font-bold text-[#101B35] sm:text-3xl">Mon planning de conduite</h1><p className="mt-2 text-sm text-slate-500">Retrouve les séances programmées et l'historique de tes leçons.</p></div></div>
      </section>
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {seances.length === 0 ? <div className="px-6 py-16 text-center"><CalendarDays className="mx-auto text-slate-300" size={32} /><h2 className="mt-3 font-semibold text-[#101B35]">Aucune séance enregistrée</h2><p className="mt-1 text-sm text-slate-500">Tes séances apparaîtront ici lorsque le Gérant les aura planifiées.</p></div> : <div className="divide-y divide-slate-100">{seances.map((seance) => {
          const statut = SEANCE_STATUSES[seance.statut] || { label: seance.statut, tone: "slate" };
          const nomMoniteur = `${seance.moniteur?.personne?.prenom || ""} ${seance.moniteur?.personne?.nom || ""}`.trim();
          return <article key={seance.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="text-sm font-semibold text-[#101B35]">{dateEtHeure(seance.date_heure_debut)}</p><p className="mt-1 text-xs text-slate-500">{seance.duree_prevue_minutes} min prévues · {nomMoniteur || "Moniteur"} · {seance.vehicule?.immatriculation || "Véhicule"}</p>{seance.statut === "terminee" && seance.duree_reelle_minutes ? <p className="mt-1 text-xs text-emerald-700">Durée réalisée : {seance.duree_reelle_minutes} min</p> : null}</div><StatusBadge label={statut.label} tone={statut.tone} /></article>;
        })}</div>}
      </section>
    </div>
  );
}
