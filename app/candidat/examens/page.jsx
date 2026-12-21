import Link from "next/link";
import { ArrowLeft, ArrowUpRight, BookOpenCheck, Clock3, History, KeyRound, ShieldCheck } from "lucide-react";
import { requireCandidatPedagogie } from "@/features/pedagogie/server";
import { entrerCodeExamen } from "@/features/pedagogie/actions/examens";
import { STATUTS_EXAMEN } from "@/features/pedagogie/constants";
import { formatNumber } from "@/lib/utils/formatters";

export const metadata = { title: "Examens blancs" };

export default async function ExamensCandidatPage({ searchParams }) {
  const { admin, candidat } = await requireCandidatPedagogie();
  const params = await searchParams;
  const [actifResult, tentativesResult] = await Promise.all([
    admin.from("tentatives_examens_blancs")
      .select("id, debut, duree_autorisee_secondes")
      .eq("candidat_id", candidat.id)
      .eq("statut", "en_cours")
      .order("debut", { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin.from("tentatives_examens_blancs")
      .select("id, score_pourcentage, debut, statut, nombre_questions")
      .eq("candidat_id", candidat.id)
      .neq("statut", "en_cours")
      .order("debut", { ascending: false })
      .limit(5),
  ]);

  if (actifResult.error || tentativesResult.error) {
    console.error("Chargement des examens du candidat :", actifResult.error || tentativesResult.error);
    throw new Error("Impossible de charger les informations des examens blancs.");
  }

  const examensRecents = tentativesResult.data || [];
  const dateFormat = (value) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Lome", dateStyle: "medium" }).format(new Date(value));

  return (
    <div className="space-y-7">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><Link href="/candidat" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-blue-700"><ArrowLeft size={16} />Tableau de bord</Link><p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-[#0F766E]">Évaluation pédagogique</p><h1 className="mt-2 text-2xl font-bold tracking-tight text-[#101B35] sm:text-3xl">Examens blancs</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Saisis le code commun communiqué par l'administrateur. Si tu fais partie des candidats inscrits à cette session, tu pourras démarrer ta propre tentative.</p></div>
        <Link href="/candidat/examens/historique" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900"><History size={17} />Mon historique</Link>
      </header>

      {params?.erreur === "code" && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">Ce code est incorrect, désactivé ou cette session ne t'est pas attribuée. Vérifie-le auprès de l'administrateur.</p>}
      {params?.erreur === "trop_tot" && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">La période de cet examen n'a pas encore commencé. Réessaie à partir de l'heure indiquée par l'administrateur.</p>}
      {params?.erreur === "expire" && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">La période de validité de ce code est terminée. Contacte l'administrateur de ton auto-école.</p>}
      {params?.erreur === "banque" && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">La banque ne contient pas encore suffisamment de questions publiées et complètes. Contacte l'administrateur.</p>}
      {params?.erreur && !["code", "trop_tot", "expire", "banque"].includes(params.erreur) && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">L'examen ne peut pas être démarré pour le moment. Réessaie ou contacte l'administrateur.</p>}

      {actifResult.data && <section className="flex flex-col justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50/70 p-5 sm:flex-row sm:items-center"><div className="flex items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-blue-700"><Clock3 size={20} /></span><div><h2 className="font-bold text-[#101B35]">Un examen est déjà en cours</h2><p className="mt-1 text-sm text-slate-600">Reprends ta tentative avant la fin du temps imparti.</p></div></div><Link href={`/candidat/examens/${actifResult.data.id}`} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700">Reprendre l'examen <ArrowUpRight size={17} /></Link></section>}

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-[#101B35] px-6 py-7 text-white sm:px-8"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-teal-300"><KeyRound size={22} /></div><p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-teal-300">Accès sécurisé</p><h2 className="mt-2 text-2xl font-bold">Entrer le code de l'examen</h2><p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">Le même code peut être partagé entre plusieurs candidats sélectionnés. Il est valable pendant la période définie par l'administrateur, et chaque candidat ne peut faire qu'une tentative.</p></div>
          <div className="px-6 py-6 sm:px-8">
            <form action={entrerCodeExamen} className="space-y-4">
              <label className="block"><span className="text-sm font-semibold text-[#101B35]">Code d'accès (8 caractères)</span><input name="codeAcces" type="text" required minLength={8} maxLength={8} autoCapitalize="characters" autoComplete="one-time-code" placeholder="Ex. : A7K9M2QX" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-4 font-mono text-xl font-bold uppercase tracking-[0.2em] text-[#101B35] outline-none placeholder:text-sm placeholder:font-normal placeholder:tracking-normal focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></label>
              <button type="submit" disabled={Boolean(actifResult.data)} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">Vérifier le code et démarrer <ArrowUpRight size={17} /></button>
            </form>
            <div className="mt-6 grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-slate-50 p-4"><div className="flex items-center gap-2 text-sm font-semibold text-[#101B35]"><Clock3 size={17} className="text-teal-700" />Chronométré</div><p className="mt-1 text-xs leading-5 text-slate-500">Le temps démarre dès l'ouverture de l'épreuve.</p></div><div className="rounded-xl bg-slate-50 p-4"><div className="flex items-center gap-2 text-sm font-semibold text-[#101B35]"><ShieldCheck size={17} className="text-blue-700" />Correction privée</div><p className="mt-1 text-xs leading-5 text-slate-500">La note s'affiche à la fin sans révéler les bonnes réponses.</p></div></div>
          </div>
        </article>

        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><BookOpenCheck size={20} /></span><h2 className="font-bold text-[#101B35]">Tes derniers résultats</h2></div>{examensRecents.length === 0 ? <p className="mt-4 text-sm leading-6 text-slate-500">Tu n'as pas encore passé d'examen blanc. Tes résultats apparaîtront ici.</p> : <div className="mt-4 divide-y divide-slate-100">{examensRecents.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 py-3"><div><p className="text-xs font-semibold text-[#101B35]">{dateFormat(item.debut)}</p><p className="mt-1 text-[11px] text-slate-400">{STATUTS_EXAMEN[item.statut]?.libelle || item.statut} · {formatNumber(item.nombre_questions)} questions</p></div><span className="text-lg font-bold text-[#0F766E]">{Number(item.score_pourcentage || 0).toLocaleString("fr-FR")} %</span></div>)}</div>}<Link href="/candidat/examens/historique" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900">Voir tout l'historique <ArrowUpRight size={15} /></Link></aside>
      </section>
    </div>
  );
}
