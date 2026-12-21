import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, BookOpen, Image as ImageIcon, Search, ShieldCheck } from "lucide-react";
import { requireRole } from "@/features/auth/server";
import { BUCKET_ILLUSTRATIONS_QUESTIONS } from "@/features/pedagogie/constants";
import { chargerLignesParQuestion, chargerToutesLesLignes } from "@/features/pedagogie/server";
import PageHeading from "@/components/ui/PageHeading";

export const metadata = { title: "Banque de questions — Consultation" };

export default async function BanqueQuestionsMoniteurPage({ searchParams }) {
  const { admin } = await requireRole("moniteur");
  const params = await searchParams;
  const recherche = typeof params?.q === "string" ? params.q.trim().toLocaleLowerCase("fr") : "";

  const questions = await chargerToutesLesLignes(() => admin
    .from("questions")
    .select("id, enonce, illustration_path, created_at")
    .eq("actif", true)
    .order("created_at", { ascending: false })
    .order("id", { ascending: true }));

  const questionIds = questions.map((item) => item.id);
  const options = questionIds.length
    ? await chargerLignesParQuestion(admin, "options_reponse", "id, question_id, texte, position, actif", questionIds, [["question_id", true], ["position", true]])
    : [];

  const optionsParQuestion = new Map();
  for (const option of options.filter((item) => item.actif)) {
    const liste = optionsParQuestion.get(option.question_id) || [];
    liste.push(option);
    optionsParQuestion.set(option.question_id, liste);
  }

  const questionsAffichees = questions
    .map((question) => ({ ...question, options: optionsParQuestion.get(question.id) || [] }))
    .filter((question) => !recherche || `${question.enonce} ${question.options.map((item) => item.texte).join(" ")}`.toLocaleLowerCase("fr").includes(recherche));

  return (
    <div className="space-y-7">
      <PageHeading eyebrow="Ressources pédagogiques" title="Banque de questions" description="Consulte les QCM publiés par l'administration pour préparer les cours et accompagner les candidats. Cet espace est en lecture seule : les créations et modifications sont réservées à l'administration." />
      <div className="flex flex-wrap items-center justify-between gap-3"><Link href="/moniteur" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-blue-700"><ArrowLeft size={16}/>Retour au tableau de bord</Link><span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700"><ShieldCheck size={15}/>Consultation seule</span></div>

      <section className="grid gap-4 sm:grid-cols-2"><article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-500">Questions publiées</p><BookOpen size={20} className="text-blue-700"/></div><p className="mt-4 text-3xl font-bold text-[#101B35]">{questions.length}</p></article><article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-500">Questions trouvées</p><Search size={20} className="text-violet-700"/></div><p className="mt-4 text-3xl font-bold text-violet-700">{questionsAffichees.length}</p></article></section>

      <form method="GET" className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row"><label className="relative min-w-0 flex-1"><span className="sr-only">Rechercher dans la banque</span><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input name="q" type="search" defaultValue={params?.q || ""} placeholder="Rechercher un énoncé ou une proposition…" className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"/></label><button className="rounded-xl bg-[#101B35] px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800">Rechercher</button></form>

      <section className="space-y-4">{!questionsAffichees.length ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center"><BookOpen className="mx-auto text-slate-300" size={34}/><h2 className="mt-3 font-semibold text-[#101B35]">Aucune question disponible</h2><p className="mt-1 text-sm text-slate-500">Les questions publiées par l'administration apparaîtront ici.</p></div> : questionsAffichees.map((question, index) => {
        const imageUrl = question.illustration_path ? admin.storage.from(BUCKET_ILLUSTRATIONS_QUESTIONS).getPublicUrl(question.illustration_path).data.publicUrl : null;
        return <article key={question.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-sm font-bold text-blue-700">{index + 1}</span><div className="min-w-0 flex-1"><p className="text-[10px] font-bold uppercase tracking-[0.15em] text-emerald-700">Question publiée</p><h2 className="mt-1 whitespace-pre-wrap text-sm font-semibold leading-6 text-[#101B35]">{question.enonce}</h2></div></div><div className="grid gap-5 p-5 sm:grid-cols-[minmax(0,1fr)_220px]">{imageUrl ? <div className="relative min-h-40 overflow-hidden rounded-xl border border-slate-100 bg-slate-50 sm:order-2"><Image src={imageUrl} alt="Illustration de la question" fill unoptimized className="object-contain p-2"/></div> : <div className="flex min-h-24 items-center justify-center rounded-xl bg-slate-50 text-slate-300 sm:order-2"><ImageIcon size={28}/></div>}<div className="space-y-2">{question.options.map((option, optionIndex) => <div key={option.id} className="flex items-start gap-3 rounded-xl border border-slate-100 px-3 py-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-600">{String.fromCharCode(65 + optionIndex)}</span><p className="pt-1 text-sm leading-5 text-slate-700">{option.texte}</p></div>)}<p className="pt-1 text-[11px] text-slate-400">{question.options.length} proposition(s) · Identifiant : {question.id.slice(0, 8).toUpperCase()}</p></div></div></article>;
      })}</section>
    </div>
  );
}
