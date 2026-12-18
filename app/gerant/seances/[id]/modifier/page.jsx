import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Save } from "lucide-react";
import { requireGerantSeances } from "@/features/seances/server";
import { chargerOptionsSeance } from "@/features/seances/queries";
import { modifierSeance } from "@/features/seances/actions/update";
import { SEANCE_ERRORS } from "@/features/seances/constants";
import { isUuid } from "@/lib/utils/validation";
import SeanceFields from "@/features/seances/components/SeanceFields";

export default async function ModifierSeancePage({ params, searchParams }) {
  const { admin } = await requireGerantSeances();
  const { id } = await params;
  const query = await searchParams;
  if (!isUuid(id)) notFound();

  const { data: seance, error } = await admin
    .from("seances_conduite")
    .select("id, candidat_id, moniteur_id, vehicule_id, date_heure_debut, duree_prevue_minutes, observations, statut")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Chargement séance à modifier :", error);
    throw new Error("Impossible de charger la séance.");
  }
  if (!seance) notFound();
  if (seance.statut !== "planifiee") notFound();

  const options = await chargerOptionsSeance(admin);
  const messageErreur = typeof query?.erreur === "string" ? SEANCE_ERRORS[query.erreur] : null;

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <section>
        <Link href={`/gerant/seances/${id}`} className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#1D4ED8]"><ArrowLeft size={17} />Retour à la séance</Link>
        <p className="mt-6 text-xs font-bold uppercase tracking-[0.15em] text-[#0F766E]">Organisation pédagogique</p>
        <h1 className="mt-2 text-2xl font-bold text-[#101B35] sm:text-3xl">Modifier la séance</h1>
        <p className="mt-2 text-sm text-slate-500">Seules les séances encore programmées peuvent être replanifiées.</p>
      </section>
      {messageErreur && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm leading-6 text-red-700">{messageErreur}</div>}
      <form action={modifierSeance} className="space-y-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <input type="hidden" name="seanceId" value={id} />
        <SeanceFields options={options} seance={seance} />
        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-end">
          <Link href={`/gerant/seances/${id}`} className="rounded-xl border border-slate-200 px-5 py-3 text-center text-sm font-semibold text-slate-600 transition hover:bg-slate-50">Annuler</Link>
          <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"><Save size={18} />Enregistrer les modifications</button>
        </div>
      </form>
    </div>
  );
}
