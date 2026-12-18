import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Award, CheckCircle2, CircleX, Clock3, ListChecks, Target } from "lucide-react";
import { requireCandidatPedagogie } from "@/features/pedagogie/server";
import { isUuid } from "@/lib/utils/validation";
import { STATUTS_EXAMEN } from "@/features/pedagogie/constants";

export const metadata = { title: "Résultat de l'examen blanc" };

function formatDuree(secondes) {
  const valeur = Math.max(0, Number(secondes) || 0);
  const minutes = Math.floor(valeur / 60);
  const reste = valeur % 60;
  return `${minutes} min ${String(reste).padStart(2, "0")} s`;
}

export default async function ResultatExamenPage({ params }) {
  const { admin, candidat } = await requireCandidatPedagogie();
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const { data: tentative, error } = await admin
    .from("tentatives_examens_blancs")
    .select("id, debut, fin, statut, nombre_questions, bonnes_reponses, score_pourcentage, seuil_reussite")
    .eq("id", id)
    .eq("candidat_id", candidat.id)
    .maybeSingle();

  if (error || !tentative) notFound();
  if (tentative.statut === "en_cours") redirect(`/candidat/examens/${id}`);

  const { data: reponses, error: reponsesError } = await admin
    .from("reponses_examens_blancs")
    .select("question_id")
    .eq("tentative_id", id);
  if (reponsesError) throw new Error("Impossible de charger le bilan de cet examen.");

  const questionsRepondues = new Set((reponses || []).map((item) => item.question_id)).size;
  const total = Number(tentative.nombre_questions || 0);
  const bonnes = Number(tentative.bonnes_reponses || 0);
  const mauvaises = Math.max(0, questionsRepondues - bonnes);
  const sansReponse = Math.max(0, total - questionsRepondues);
  const score = Number(tentative.score_pourcentage || 0);
  const seuil = Number(tentative.seuil_reussite ?? 80);
  const reussi = score >= seuil;
  const duree = tentative.fin && tentative.debut
    ? Math.floor((new Date(tentative.fin).getTime() - new Date(tentative.debut).getTime()) / 1000)
    : 0;
  const dateExamen = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Africa/Lome", dateStyle: "full", timeStyle: "short",
  }).format(new Date(tentative.debut));
  const statut = STATUTS_EXAMEN[tentative.statut]?.libelle || tentative.statut;

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <header>
        <Link href="/candidat/examens/historique" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-blue-700"><ArrowLeft size={16} />Retour à l'historique</Link>
        <p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-[#0F766E]">Bilan de l'évaluation</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#101B35] sm:text-3xl">Résultat de l'examen blanc</h1>
        <p className="mt-2 text-sm text-slate-500">{dateExamen} · {statut}</p>
      </header>

      <section className={`relative overflow-hidden rounded-3xl p-7 text-white shadow-sm sm:p-9 ${reussi ? "bg-gradient-to-br from-emerald-800 to-teal-700" : "bg-gradient-to-br from-[#101B35] to-slate-800"}`}>
        <div className="pointer-events-none absolute -right-12 -top-20 h-56 w-56 rounded-full border-[28px] border-white/[0.06]" />
        <div className="relative z-10 flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15"><Award size={29} /></span>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.18em] text-white/70">{reussi ? "Objectif atteint" : "Objectif non atteint"}</p>
          <p className="mt-2 text-5xl font-extrabold tracking-tight sm:text-6xl">{score.toLocaleString("fr-FR")} %</p>
          <p className="mt-2 text-sm text-white/75">{bonnes} bonne(s) réponse(s) sur {total} · Seuil : {seuil.toLocaleString("fr-FR")} %</p>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center gap-2 text-emerald-700"><CheckCircle2 size={18} /><span className="text-xs font-semibold">Bonnes réponses</span></div><p className="mt-3 text-3xl font-bold text-[#101B35]">{bonnes}</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center gap-2 text-red-700"><CircleX size={18} /><span className="text-xs font-semibold">Réponses incorrectes</span></div><p className="mt-3 text-3xl font-bold text-[#101B35]">{mauvaises}</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center gap-2 text-amber-700"><ListChecks size={18} /><span className="text-xs font-semibold">Sans réponse</span></div><p className="mt-3 text-3xl font-bold text-[#101B35]">{sansReponse}</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center gap-2 text-blue-700"><Clock3 size={18} /><span className="text-xs font-semibold">Durée utilisée</span></div><p className="mt-3 text-2xl font-bold text-[#101B35]">{formatDuree(duree)}</p></article>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><Target size={20} /></span><div><h2 className="font-bold text-[#101B35]">Suivi de ta progression</h2><p className="mt-1 text-xs text-slate-400">Retrouve tes résultats et compare tes prochaines tentatives.</p></div></div>
        <div className="mt-5 rounded-xl bg-slate-50 p-4"><div className="flex items-center justify-between gap-3 text-sm"><span className="font-semibold text-slate-600">Ton score</span><strong className="text-[#101B35]">{score.toLocaleString("fr-FR")} %</strong></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200"><div className={`h-full rounded-full ${reussi ? "bg-emerald-600" : "bg-blue-600"}`} style={{ width: `${Math.min(100, Math.max(0, score))}%` }} /></div></div>
        <p className="mt-5 rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-xs leading-5 text-blue-900">Pour préserver le caractère de l'examen blanc, les bonnes réponses, les choix détaillés et les explications ne sont pas affichés après la soumission.</p>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row"><Link href="/candidat/examens" className="inline-flex flex-1 items-center justify-center rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700">Saisir un nouveau code</Link><Link href="/candidat/examens/historique" className="inline-flex flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-[#101B35] transition hover:bg-slate-50">Voir mon historique</Link></div>
    </div>
  );
}
