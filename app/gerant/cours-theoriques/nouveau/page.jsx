import Link from "next/link";
import { ArrowLeft, BookOpenCheck, CalendarPlus } from "lucide-react";
import { requireGerantSeances } from "@/features/seances/server";
import { chargerOptionsCoursTheorique } from "@/features/seances/queries";
import { creerCoursTheorique } from "@/features/seances/actions/cours-theoriques";

export const metadata = { title: "Programmer un cours théorique" };

export default async function NouveauCoursTheoriquePage({ searchParams }) {
  const { admin } = await requireGerantSeances();
  const params = await searchParams;
  const options = await chargerOptionsCoursTheorique(admin);

  const erreurs = {
    champs: "Renseigne le titre, le moniteur, la date, la durée et au moins un candidat.",
    moniteur: "Le moniteur sélectionné n'est pas actif ou n'existe pas.",
    candidats: "Tous les candidats sélectionnés doivent avoir un dossier et un compte actifs.",
    participants: "Le cours n'a pas pu être associé à tous les candidats. Vérifie le terminal puis réessaie.",
    technique: "Une erreur technique est survenue pendant la création du cours.",
  };

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <section>
        <Link href="/gerant/cours-theoriques" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-blue-700"><ArrowLeft size={17}/>Retour aux cours théoriques</Link>
        <p className="mt-6 text-xs font-bold uppercase tracking-[0.15em] text-teal-700">Organisation pédagogique</p>
        <h1 className="mt-2 text-2xl font-bold text-[#101B35] sm:text-3xl">Programmer un cours théorique</h1>
        <p className="mt-2 text-sm text-slate-500">Un même cours peut être attribué à plusieurs candidats en formation.</p>
      </section>

      {params?.erreur && erreurs[params.erreur] && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">{erreurs[params.erreur]}</p>}
      {(!options.candidats.length || !options.moniteurs.length) && <p className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-800">Il faut au moins un candidat actif avec un compte actif et un moniteur actif pour programmer un cours.</p>}

      <form action={creerCoursTheorique} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <section className="grid gap-5 sm:grid-cols-2">
          <label className="block sm:col-span-2"><span className="text-sm font-semibold text-[#101B35]">Intitulé du cours *</span><input name="titre" required maxLength={160} placeholder="Ex. : Signalisation routière et panneaux" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"/></label>
          <label className="block"><span className="text-sm font-semibold text-[#101B35]">Moniteur responsable *</span><select name="moniteurId" required defaultValue="" className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"><option value="" disabled>Choisir un moniteur</option>{options.moniteurs.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          <label className="block"><span className="text-sm font-semibold text-[#101B35]">Lieu / salle</span><input name="lieu" maxLength={180} placeholder="Ex. : Salle de cours 1" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"/></label>
          <label className="block"><span className="text-sm font-semibold text-[#101B35]">Date et heure *</span><input name="dateHeureDebut" type="datetime-local" required className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"/></label>
          <label className="block"><span className="text-sm font-semibold text-[#101B35]">Durée (minutes) *</span><input name="dureePrevueMinutes" type="number" min="15" max="480" step="5" defaultValue="60" required className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"/></label>
          <label className="block sm:col-span-2"><span className="text-sm font-semibold text-[#101B35]">Description du cours</span><textarea name="description" rows={3} maxLength={4000} placeholder="Objectifs et notions abordées…" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"/></label>
        </section>

        <section className="border-t border-slate-100 pt-5">
          <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><BookOpenCheck size={20}/></span><div><h2 className="font-bold text-[#101B35]">Candidats participants *</h2><p className="mt-1 text-xs text-slate-500">Sélectionne un ou plusieurs candidats actifs. Chaque candidat verra ce cours dans son planning.</p></div></div>
          {options.candidats.length ? <div className="mt-4 grid gap-2 sm:grid-cols-2">{options.candidats.map((item) => <label key={item.id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-blue-300 hover:bg-blue-50/40"><input type="checkbox" name="candidatIds" value={item.id} className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600"/><span className="min-w-0"><span className="block text-sm font-semibold text-[#101B35]">{item.label.split(" — ")[0]}</span><span className="mt-0.5 block text-xs text-slate-400">{item.numero_dossier}</span></span></label>)}</div> : <p className="mt-4 text-sm text-slate-500">Aucun candidat admissible.</p>}
        </section>

        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end"><Link href="/gerant/cours-theoriques" className="rounded-xl border border-slate-200 px-5 py-3 text-center text-sm font-semibold text-slate-600">Annuler</Link><button type="submit" disabled={!options.candidats.length || !options.moniteurs.length} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"><CalendarPlus size={18}/>Enregistrer le cours</button></div>
      </form>
    </div>
  );
}
