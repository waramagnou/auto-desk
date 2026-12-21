import Link from "next/link";
import { ArrowLeft, BookOpenCheck, CalendarDays, CheckCircle2, CreditCard, History, UserRound } from "lucide-react";

export const metadata = { title: "Aperçu — Espace candidat" };

const cartes = [
  { label: "Examens réalisés", detail: "Nombre d'examens blancs terminés", Icon: BookOpenCheck, tone: "bg-blue-50 text-blue-700" },
  { label: "Prochaines séances", detail: "Séances de conduite à venir", Icon: CalendarDays, tone: "bg-teal-50 text-teal-700" },
  { label: "Dernier score", detail: "Résultat de ta dernière épreuve", Icon: CheckCircle2, tone: "bg-violet-50 text-violet-700" },
  { label: "Solde restant", detail: "Montant restant à régler", Icon: CreditCard, tone: "bg-amber-50 text-amber-700" },
];

export default function DemoCandidatPage() {
  return (
    <main className="min-h-screen bg-[#F6F8FC] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-7">
        <div className="flex flex-wrap items-center justify-between gap-3"><Link href="/demo" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-blue-700"><ArrowLeft size={16} />Tous les aperçus</Link><span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800">APERÇU DE L'INTERFACE · SANS DONNÉES</span></div>
        <section className="rounded-3xl bg-[#101B35] px-6 py-8 text-white sm:px-8"><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-300">Espace candidat</p><h1 className="mt-3 text-3xl font-bold">Mon tableau de bord</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">Retrouve tes informations personnelles, ton planning de conduite, ton suivi financier et tes examens blancs.</p></section>
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cartes.map(({ label, detail, Icon, tone }) => <article key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-600">{label}</p><span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}><Icon size={20} /></span></div><p className="mt-4 text-3xl font-bold text-slate-300">—</p><p className="mt-1 text-xs text-slate-400">{detail}</p></article>)}</section>
        <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"><div className="bg-[#101B35] px-6 py-6 text-white"><p className="text-xs font-bold uppercase tracking-[0.15em] text-teal-300">Examens blancs</p><h2 className="mt-2 text-xl font-bold">Entre le code communiqué par ton auto-école.</h2><p className="mt-2 text-sm leading-6 text-slate-300">L'administrateur peut planifier une session pour plusieurs candidats et leur communiquer le même code d'accès.</p></div><div className="p-6"><label className="block"><span className="text-sm font-semibold text-[#101B35]">Code d'accès commun</span><input disabled placeholder="Le code communiqué par l'administrateur" className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-mono text-lg font-bold tracking-[0.12em] text-slate-400" /></label><button disabled className="mt-3 rounded-xl bg-slate-300 px-5 py-3 text-sm font-semibold text-white">Accéder à l'examen</button><p className="mt-3 text-xs text-slate-400">Dans le véritable espace, le code est vérifié côté serveur et seuls les candidats inscrits à la session peuvent l'utiliser.</p></div></article>
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><UserRound size={20} /></span><h2 className="font-bold text-[#101B35]">Mes informations</h2></div><dl className="mt-5 space-y-3 text-sm">{["Nom complet", "E-mail", "Téléphone", "Numéro de dossier"].map((label) => <div key={label}><dt className="text-xs text-slate-400">{label}</dt><dd className="mt-1 font-medium text-slate-400">—</dd></div>)}</dl></article>
        </section>
        <section className="grid gap-5 lg:grid-cols-2"><article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><h2 className="font-bold text-[#101B35]">Planning de conduite</h2><CalendarDays className="text-blue-700" size={20} /></div><div className="mt-4 rounded-xl bg-slate-50 px-4 py-8 text-center"><p className="text-sm font-semibold text-slate-600">Tes séances apparaîtront ici.</p><p className="mt-1 text-xs text-slate-400">Aucune donnée n'est chargée dans cet aperçu.</p></div></article><article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><h2 className="font-bold text-[#101B35]">Résultats et progression</h2><History className="text-violet-700" size={20} /></div><div className="mt-4 rounded-xl bg-slate-50 px-4 py-8 text-center"><p className="text-sm font-semibold text-slate-600">Tes résultats apparaîtront ici.</p><p className="mt-1 text-xs text-slate-400">L'historique réel sera visible après connexion à ton compte.</p></div></article></section>
        <p className="text-center text-xs text-slate-400">Cette page montre uniquement l'organisation visuelle. Connecte-toi à ton compte candidat pour consulter tes propres informations.</p>
      </div>
    </main>
  );
}
