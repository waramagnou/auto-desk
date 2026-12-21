import Link from "next/link";
import { ArrowLeft, Award, ChartColumn, Clock3, GraduationCap } from "lucide-react";
import { requireRole } from "@/features/auth/server";
import { chargerCandidatsAffectesMoniteur, chargerResultatsExamensMoniteur } from "@/features/moniteurs/queries";
import { STATUTS_EXAMEN } from "@/features/pedagogie/constants";
import PageHeading from "@/components/ui/PageHeading";

export const metadata = { title: "Résultats des examens blancs" };

function dateEtHeure(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Lome", dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function duree(tentative) {
  if (!tentative.debut || !tentative.fin) return "—";
  const secondes = Math.max(0, Math.floor((new Date(tentative.fin).getTime() - new Date(tentative.debut).getTime()) / 1000));
  return `${Math.floor(secondes / 60)} min ${String(secondes % 60).padStart(2, "0")} s`;
}

export default async function MoniteurResultatsPage() {
  const { profile, admin } = await requireRole("moniteur");
  const { data: moniteur, error: moniteurError } = await admin
    .from("moniteurs")
    .select("id")
    .eq("personne_id", profile.personne_id)
    .maybeSingle();

  if (moniteurError) {
    console.error("Dossier du moniteur :", moniteurError);
    throw new Error("Impossible de charger le dossier du moniteur.");
  }

  const candidats = await chargerCandidatsAffectesMoniteur(admin, moniteur?.id);
  const resultats = await chargerResultatsExamensMoniteur(admin, candidats);
  const moyenne = resultats.length
    ? resultats.reduce((total, item) => total + Number(item.score_pourcentage || 0), 0) / resultats.length
    : null;
  const reussites = resultats.filter((item) => Number(item.score_pourcentage || 0) >= Number(item.seuil_reussite ?? 80)).length;

  return (
    <div className="space-y-7">
      <PageHeading eyebrow="Suivi pédagogique" title="Résultats des examens blancs" description="Consulte les résultats enregistrés par les candidats qui te sont attribués. Les réponses détaillées et les bonnes réponses ne sont pas exposées dans cet espace." />
      <div className="flex flex-wrap items-center justify-between gap-3"><Link href="/moniteur/candidats" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-blue-700"><ArrowLeft size={16}/>Mes candidats</Link><Link href="/moniteur/pedagogie/questions" className="text-sm font-semibold text-blue-700 hover:text-blue-900">Consulter la banque de questions →</Link></div>

      <section className="grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-500">Examens terminés</p><GraduationCap size={20} className="text-blue-700"/></div><p className="mt-4 text-3xl font-bold text-[#101B35]">{resultats.length}</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-500">Score moyen</p><ChartColumn size={20} className="text-violet-700"/></div><p className="mt-4 text-3xl font-bold text-[#101B35]">{moyenne === null ? "—" : `${moyenne.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`}</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-500">Objectifs atteints</p><Award size={20} className="text-emerald-700"/></div><p className="mt-4 text-3xl font-bold text-emerald-700">{reussites}</p></article>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-5"><h2 className="font-bold text-[#101B35]">Historique des résultats</h2><p className="mt-1 text-xs text-slate-400">Uniquement les candidats liés à tes séances de conduite ou à tes cours théoriques.</p></div>
        {!resultats.length ? (
          <div className="px-6 py-14 text-center"><Clock3 className="mx-auto text-slate-300" size={32}/><h3 className="mt-3 font-semibold text-[#101B35]">Aucun résultat disponible</h3><p className="mt-1 text-sm text-slate-500">Les résultats apparaîtront ici dès qu'un de tes candidats aura terminé un examen blanc.</p></div>
        ) : (
          <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3 font-semibold">Candidat</th><th className="px-5 py-3 font-semibold">Examen</th><th className="px-5 py-3 font-semibold">Date</th><th className="px-5 py-3 font-semibold">Résultat</th><th className="px-5 py-3 font-semibold">Durée</th><th className="px-5 py-3 font-semibold">Statut</th></tr></thead><tbody className="divide-y divide-slate-100">{resultats.map((item) => {
            const personne = item.candidat?.personne || {};
            const nom = `${personne.prenom || ""} ${personne.nom || ""}`.trim() || "Candidat";
            const score = Number(item.score_pourcentage || 0);
            const reussi = score >= Number(item.seuil_reussite ?? 80);
            const statut = STATUTS_EXAMEN[item.statut] || { libelle: item.statut || "Terminé", style: "bg-slate-100 text-slate-600" };
            return <tr key={item.id} className="align-middle hover:bg-slate-50/70"><td className="px-5 py-4"><p className="font-semibold text-[#101B35]">{nom}</p><p className="mt-1 text-xs text-slate-400">Dossier {item.candidat?.numero_dossier || "—"}</p></td><td className="px-5 py-4 text-slate-600">{item.programme?.titre || "Examen blanc"}</td><td className="px-5 py-4 text-slate-600">{dateEtHeure(item.debut)}</td><td className="px-5 py-4"><p className="font-bold text-[#101B35]">{score.toLocaleString("fr-FR")} %</p><p className="mt-1 text-[11px] text-slate-400">{item.bonnes_reponses ?? 0}/{item.nombre_questions || 0} bonnes réponses</p></td><td className="px-5 py-4 text-slate-600">{duree(item)}</td><td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${reussi ? "bg-emerald-50 text-emerald-700" : statut.style}`}>{reussi ? "Objectif atteint" : statut.libelle}</span></td></tr>;
          })}</tbody></table></div>
        )}
      </section>
    </div>
  );
}
