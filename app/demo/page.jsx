import Link from "next/link";
import { ArrowUpRight, GraduationCap, UserRound } from "lucide-react";

export const metadata = { title: "Aperçu des espaces" };

export default function DemoIndexPage() {
  return (
    <main className="min-h-screen bg-[#F6F8FC] px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-4xl">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-700">AutoDesk · démonstration</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#101B35]">Aperçu des espaces utilisateurs</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">Ces pages de démonstration permettent de découvrir séparément les interfaces candidat et moniteur sans créer de compte. Aucune donnée réelle n'est chargée et aucune action n'est enregistrée.</p>
        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          <Link href="/demo/candidat" className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700"><GraduationCap size={24} /></span>
            <h2 className="mt-5 text-xl font-bold text-[#101B35]">Espace candidat</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">Profil, séances de conduite, situation financière et accès aux examens blancs.</p>
            <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-blue-700">Voir la démonstration <ArrowUpRight size={16} className="transition group-hover:translate-x-1" /></span>
          </Link>
          <Link href="/demo/moniteur" className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-700"><UserRound size={24} /></span>
            <h2 className="mt-5 text-xl font-bold text-[#101B35]">Espace moniteur</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">Planning, dossiers des candidats attribués, résultats des examens blancs et banque de questions en consultation.</p>
            <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-blue-700">Voir la démonstration <ArrowUpRight size={16} className="transition group-hover:translate-x-1" /></span>
          </Link>
        </div>
        <Link href="/connexion" className="mt-8 inline-flex text-sm font-semibold text-slate-500 hover:text-blue-700">Retour à la connexion</Link>
      </div>
    </main>
  );
}
