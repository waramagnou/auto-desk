import Link from "next/link";
import { ArrowLeft, CalendarDays, CheckCircle2, Clock3, GraduationCap, Users } from "lucide-react";

export const metadata = { title: "Aperçu — Espace moniteur" };

const cartes = [
  { label: "Séances planifiées", Icon: CalendarDays, tone: "bg-blue-50 text-blue-700" },
  { label: "Candidats affectés", Icon: Users, tone: "bg-violet-50 text-violet-700" },
  { label: "Séances effectuées", Icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-700" },
  { label: "Heures enregistrées", Icon: Clock3, tone: "bg-amber-50 text-amber-700" },
];

export default function DemoMoniteurPage() {
  return (
    <main className="min-h-screen bg-[#F6F8FC] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-7">
        <div className="flex flex-wrap items-center justify-between gap-3"><Link href="/demo" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-blue-700"><ArrowLeft size={16} />Tous les aperçus</Link><span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800">APERÇU DE L'INTERFACE · SANS DONNÉES</span></div>
        <section className="rounded-3xl bg-[#101B35] px-6 py-8 text-white sm:px-8"><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-300">Espace moniteur</p><h1 className="mt-3 text-3xl font-bold">Mon tableau de bord</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">Ton espace de travail rassemble ton planning, les dossiers des candidats qui te sont attribués, les résultats de leurs examens blancs et la banque de questions en consultation.</p></section>
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cartes.map(({ label, Icon, tone }) => <article key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold text-slate-600">{label}</p><span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}><Icon size={20} /></span></div><p className="mt-5 text-3xl font-bold tracking-tight text-slate-300">—</p></article>)}</section>
        <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]"><article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="flex items-center justify-between border-b border-slate-100 px-5 py-5"><div><h2 className="font-bold text-[#101B35]">Mon planning personnel</h2><p className="mt-1 text-xs text-slate-400">Liste des séances attribuées par l'administrateur.</p></div><CalendarDays className="text-blue-700" size={20} /></div><div className="px-5 py-10 text-center"><p className="text-sm font-semibold text-slate-600">Aucune séance chargée dans cet aperçu.</p><p className="mt-1 text-xs text-slate-400">Ton vrai planning sera affiché après connexion à ton compte.</p></div></article>
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><GraduationCap size={20} /></span><h2 className="font-bold text-[#101B35]">Candidats affectés</h2></div><div className="mt-5 rounded-xl bg-slate-50 px-4 py-8 text-center"><p className="text-sm font-semibold text-slate-600">Les candidats affectés apparaîtront ici.</p><p className="mt-1 text-xs text-slate-400">Aucune donnée réelle n'est affichée sur la page de démonstration.</p></div></article></section>
        <section className="grid gap-4 md:grid-cols-3">
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><Users className="text-violet-700" size={21}/><h2 className="mt-3 font-bold text-[#101B35]">Mes candidats</h2><p className="mt-1 text-xs leading-5 text-slate-500">Consultation des informations personnelles et administratives des candidats attribués.</p></article>
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><CheckCircle2 className="text-emerald-700" size={21}/><h2 className="mt-3 font-bold text-[#101B35]">Résultats des examens</h2><p className="mt-1 text-xs leading-5 text-slate-500">Suivi des scores des examens blancs passés par les candidats attribués.</p></article>
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><GraduationCap className="text-blue-700" size={21}/><h2 className="mt-3 font-bold text-[#101B35]">Banque de questions</h2><p className="mt-1 text-xs leading-5 text-slate-500">Consultation des énoncés et propositions publiés par l'administration, sans modification.</p></article>
        </section>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-start gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><Clock3 size={21} /></span><div><h2 className="font-bold text-[#101B35]">Suivi des heures de conduite</h2><p className="mt-1 text-xs leading-5 text-slate-500">Le total est calculé à partir des durées réelles des séances terminées.</p></div></div><p className="text-2xl font-extrabold text-slate-300">—</p></div></article>
        <p className="text-center text-xs text-slate-400">Cette page montre uniquement l'organisation visuelle. Connecte-toi à ton compte moniteur pour consulter les séances réelles.</p>
      </div>
    </main>
  );
}
