import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Award, Clock3, History, ListChecks } from "lucide-react";
import { requireCandidatPedagogie } from "@/features/pedagogie/server";
import { STATUTS_EXAMEN } from "@/features/pedagogie/constants";
import { formatNumber } from "@/lib/utils/formatters";

export const metadata = { title: "Historique des examens blancs" };

function dateEtHeure(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Africa/Lome", dateStyle: "medium", timeStyle: "short",
  }).format(new Date(value));
}

function duree(secondes) {
  const minutes = Math.floor(Math.max(0, Number(secondes) || 0) / 60);
  const reste = Math.max(0, Number(secondes) || 0) % 60;
  return `${minutes} min ${String(reste).padStart(2, "0")} s`;
}

export default async function HistoriqueExamensPage() {
  const { admin, candidat } = await requireCandidatPedagogie();
  const { data: tentatives, error } = await admin
    .from("tentatives_examens_blancs")
    .select("id, debut, fin, duree_autorisee_secondes, nombre_questions, bonnes_reponses, score_pourcentage, statut, seuil_reussite")
    .eq("candidat_id", candidat.id)
    .neq("statut", "en_cours")
    .order("debut", { ascending: false })
    .limit(100);

  if (error) {
    console.error("Historique des examens du candidat :", error);
    throw new Error("Impossible de charger ton historique d'examens.");
  }

  return (
    <div className="space-y-7">
      <header>
        <Link href="/candidat/examens" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-blue-700"><ArrowLeft size={16} />Retour aux examens blancs</Link>
        <p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-[#0F766E]">Suivi de progression</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#101B35] sm:text-3xl">Historique des examens</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Retrouve les résultats de tes examens blancs précédents et observe ta progression dans le temps.</p>
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><History size={20} /></span><p className="mt-4 text-3xl font-bold text-[#101B35]">{formatNumber(tentatives.length)}</p><p className="mt-1 text-xs text-slate-500">Examens réalisés</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Award size={20} /></span><p className="mt-4 text-3xl font-bold text-[#101B35]">{tentatives.length ? `${(tentatives.reduce((somme, item) => somme + Number(item.score_pourcentage || 0), 0) / tentatives.length).toFixed(1).replace(".", ",")} %` : "—"}</p><p className="mt-1 text-xs text-slate-500">Score moyen</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><ListChecks size={20} /></span><p className="mt-4 text-3xl font-bold text-[#101B35]">{formatNumber(tentatives.filter((item) => Number(item.score_pourcentage || 0) >= Number(item.seuil_reussite ?? 80)).length)}</p><p className="mt-1 text-xs text-slate-500">Objectifs atteints</p></article>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center"><div><h2 className="font-bold text-[#101B35]">Tes tentatives</h2><p className="mt-1 text-xs text-slate-400">Les résultats restent disponibles après chaque examen.</p></div><Link href="/candidat/examens" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900">Nouvel examen <ArrowUpRight size={15} /></Link></div>
        {tentatives.length === 0 ? (
          <div className="px-5 py-14 text-center"><Clock3 className="mx-auto text-slate-300" size={30} /><h3 className="mt-3 font-semibold text-[#101B35]">Aucun examen terminé</h3><p className="mt-1 text-sm text-slate-500">Tes résultats apparaîtront ici après ton premier examen blanc.</p><Link href="/candidat/examens" className="mt-5 inline-flex rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700">Commencer un examen</Link></div>
        ) : (
          <div className="divide-y divide-slate-100">
            {tentatives.map((item) => {
              const statut = STATUTS_EXAMEN[item.statut] || { libelle: item.statut, style: "bg-slate-100 text-slate-600" };
              const score = Number(item.score_pourcentage || 0);
              const objectifAtteint = score >= Number(item.seuil_reussite ?? 80);
              const dureeUtilisee = item.fin && item.debut ? Math.floor((new Date(item.fin).getTime() - new Date(item.debut).getTime()) / 1000) : 0;
              return (
                <article key={item.id} className="flex flex-col gap-4 px-5 py-5 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-bold text-[#101B35]">{dateEtHeure(item.debut)}</p><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${statut.style}`}>{statut.libelle}</span></div><p className="mt-2 text-xs text-slate-500">{item.nombre_questions} questions · {item.bonnes_reponses ?? 0} bonne(s) réponse(s) · {duree(dureeUtilisee)}</p></div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end"><div className="text-left sm:text-right"><p className="text-xl font-extrabold tabular-nums text-[#101B35]">{score.toLocaleString("fr-FR")} %</p><p className={`mt-0.5 text-[11px] font-semibold ${objectifAtteint ? "text-emerald-700" : "text-slate-400"}`}>{objectifAtteint ? "Objectif atteint" : "Objectif non atteint"}</p></div><Link href={`/candidat/examens/${item.id}/resultat`} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700">Voir le bilan <ArrowUpRight size={14} /></Link></div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
