import Link from "next/link";
import { ArrowLeft, CalendarPlus } from "lucide-react";
import { requireGerantSeances } from "@/features/seances/server";
import { chargerOptionsSeance } from "@/features/seances/queries";
import { creerSeance } from "@/features/seances/actions/create";
import { SEANCE_ERRORS } from "@/features/seances/constants";
import SeanceFields from "@/features/seances/components/SeanceFields";

export default async function NouvelleSeancePage({ searchParams }) {
  const { admin } = await requireGerantSeances();
  const params = await searchParams;
  const options = await chargerOptionsSeance(admin);
  const messageErreur = typeof params?.erreur === "string" ? SEANCE_ERRORS[params.erreur] : null;

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <section>
        <Link href="/gerant/seances" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#1D4ED8]"><ArrowLeft size={17} />Retour au planning</Link>
        <p className="mt-6 text-xs font-bold uppercase tracking-[0.15em] text-[#0F766E]">Organisation pédagogique</p>
        <h1 className="mt-2 text-2xl font-bold text-[#101B35] sm:text-3xl">Programmer une séance</h1>
        <p className="mt-2 text-sm text-slate-500">Affecte un candidat, un moniteur et un véhicule à un créneau de conduite.</p>
      </section>

      {messageErreur && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm leading-6 text-red-700">{messageErreur}</div>}

      {(options.candidats.length === 0 || options.moniteurs.length === 0 || options.vehicules.length === 0) && (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm leading-6 text-amber-800">
          Pour programmer une séance, il faut au moins un candidat en attente ou actif, un moniteur actif et un véhicule disponible. Vérifie les modules correspondants.
        </div>
      )}

      <form action={creerSeance} className="space-y-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <SeanceFields options={options} />
        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-end">
          <Link href="/gerant/seances" className="rounded-xl border border-slate-200 px-5 py-3 text-center text-sm font-semibold text-slate-600 transition hover:bg-slate-50">Annuler</Link>
          <button type="submit" disabled={!options.candidats.length || !options.moniteurs.length || !options.vehicules.length} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"><CalendarPlus size={18} />Enregistrer la séance</button>
        </div>
      </form>
    </div>
  );
}
