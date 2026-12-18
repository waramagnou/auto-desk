import Image from "next/image";
import Link from "next/link";
import { BookOpen, CheckCircle2, CirclePlus, Image as ImageIcon, Pencil, Plus, Search, ShieldCheck } from "lucide-react";
import { chargerLignesParQuestion, chargerToutesLesLignes, requireGerantPedagogie } from "@/features/pedagogie/server";
import { BUCKET_ILLUSTRATIONS_QUESTIONS } from "@/features/pedagogie/constants";
import { changerPublicationQuestion } from "@/features/pedagogie/actions/questions";
import PageHeading from "@/components/ui/PageHeading";

export const metadata = { title: "Banque de questions" };

export default async function BanqueQuestionsPage({ searchParams }) {
  const { admin } = await requireGerantPedagogie();
  const params = await searchParams;
  const recherche = typeof params?.q === "string" ? params.q.trim().toLocaleLowerCase("fr") : "";
  const questions = await chargerToutesLesLignes(() => admin
    .from("questions")
    .select("id, enonce, illustration_path, actif")
    .order("created_at", { ascending: false })
    .order("id", { ascending: true }));

  const questionIds = questions.map((item) => item.id);
  const [options, correctes] = questionIds.length ? await Promise.all([
    chargerLignesParQuestion(admin, "options_reponse", "id, question_id", questionIds, [["question_id", true]]),
    chargerLignesParQuestion(admin, "reponses_correctes_questions", "question_id, option_reponse_id", questionIds, [["question_id", true]]),
  ]) : [[], []];
  const optionsCount = new Map();
  const correctesCount = new Map();
  for (const option of options) optionsCount.set(option.question_id, (optionsCount.get(option.question_id) || 0) + 1);
  for (const option of correctes) correctesCount.set(option.question_id, (correctesCount.get(option.question_id) || 0) + 1);

  const questionsAffichees = questions.map((item) => ({
    ...item,
    nombreOptions: optionsCount.get(item.id) || 0,
    nombreCorrectes: correctesCount.get(item.id) || 0,
  })).filter((item) => !recherche || item.enonce.toLocaleLowerCase("fr").includes(recherche));

  const totalPubliees = questions.filter((item) => item.actif).length;
  const totalBrouillons = questions.length - totalPubliees;

  return (
    <div className="space-y-7">
      <PageHeading
        eyebrow="Préparation au code de la route"
        title="Banque de questions"
        description="Enregistre les QCM qui alimenteront les examens blancs. Chaque question peut avoir une ou plusieurs bonnes réponses, avec une illustration facultative."
        action={<Link href="/gerant/pedagogie/questions/nouveau" className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"><Plus size={17} />Nouvelle question</Link>}
      />

      {params?.enregistre === "1" && <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={17} />La question a été enregistrée.</p>}
      {params?.etat === "1" && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">L'état de publication a été mis à jour.</p>}
      {params?.erreur && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{params.erreur === "question_incomplete" ? "Cette question doit contenir au moins deux propositions et une bonne réponse avant publication." : "Une opération n'a pas pu aboutir. Vérifie les informations ou consulte les journaux du serveur."}</p>}

      <section className="grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><span className="text-sm font-semibold text-slate-500">Questions enregistrées</span><BookOpen className="text-blue-700" size={20} /></div><p className="mt-4 text-3xl font-bold text-[#101B35]">{questions.length}</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><span className="text-sm font-semibold text-slate-500">Questions publiées</span><ShieldCheck className="text-emerald-700" size={20} /></div><p className="mt-4 text-3xl font-bold text-emerald-700">{totalPubliees}</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><span className="text-sm font-semibold text-slate-500">Brouillons</span><Pencil className="text-amber-700" size={20} /></div><p className="mt-4 text-3xl font-bold text-amber-700">{totalBrouillons}</p></article>
      </section>

      <form method="GET" className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
        <label className="relative min-w-0 flex-1"><span className="sr-only">Rechercher une question</span><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input type="search" name="q" defaultValue={params?.q || ""} placeholder="Rechercher dans les énoncés..." className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></label>
        <button className="rounded-xl bg-[#101B35] px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800">Rechercher</button>
      </form>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center"><div><h2 className="font-bold text-[#101B35]">Questions de la banque</h2><p className="mt-1 text-xs text-slate-400">{questionsAffichees.length} résultat(s) · seules les questions publiées et complètes alimentent les examens.</p></div><Link href="/gerant/pedagogie/examens" className="text-sm font-semibold text-blue-700 hover:text-blue-900">Planifier un examen blanc →</Link></div>
        {questionsAffichees.length === 0 ? <div className="px-6 py-14 text-center"><CirclePlus className="mx-auto text-slate-300" size={32} /><h3 className="mt-3 font-semibold text-[#101B35]">Aucune question trouvée</h3><p className="mt-1 text-sm text-slate-500">Ajoute une question ou modifie ta recherche.</p><Link href="/gerant/pedagogie/questions/nouveau" className="mt-4 inline-flex rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white">Créer une question</Link></div> : (
          <div className="divide-y divide-slate-100">{questionsAffichees.map((question) => {
            const imageUrl = question.illustration_path ? admin.storage.from(BUCKET_ILLUSTRATIONS_QUESTIONS).getPublicUrl(question.illustration_path).data.publicUrl : null;
            return <article key={question.id} className="flex flex-col gap-4 px-5 py-5 transition hover:bg-slate-50/70 lg:flex-row lg:items-center">
              {imageUrl ? <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50"><Image src={imageUrl} alt="Illustration de la question" fill unoptimized className="object-contain p-1" /></div> : <div className="flex h-20 w-24 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-300"><ImageIcon size={25} /></div>}
              <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${question.actif ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{question.actif ? "Publiée" : "Brouillon"}</span></div><h3 className="mt-2 line-clamp-2 text-sm font-semibold leading-6 text-[#101B35]">{question.enonce}</h3><p className="mt-1 text-xs text-slate-400">{question.nombreOptions} propositions · {question.nombreCorrectes} bonne(s) réponse(s) définie(s)</p></div>
              <div className="flex flex-wrap items-center gap-2 lg:justify-end"><Link href={`/gerant/pedagogie/questions/${question.id}/modifier`} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-white"><Pencil size={14} />Modifier</Link><form action={changerPublicationQuestion}><input type="hidden" name="id" value={question.id} /><input type="hidden" name="actif" value={question.actif ? "false" : "true"} /><button className={`rounded-lg px-3 py-2.5 text-xs font-semibold transition ${question.actif ? "bg-amber-50 text-amber-800 hover:bg-amber-100" : "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"}`}>{question.actif ? "Dépublier" : "Publier"}</button></form></div>
            </article>;
          })}</div>
        )}
      </section>
    </div>
  );
}
