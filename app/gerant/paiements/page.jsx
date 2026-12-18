import Link from "next/link";
import { Wallet, Search, Eye, TrendingUp, CircleDollarSign } from "lucide-react";
import { requireGerantPaiements } from "@/features/paiements/server";
import { formatCurrency, formatNumber } from "@/lib/utils/formatters";

export default async function PaiementsPage({ searchParams }) {
  const { admin } = await requireGerantPaiements();
  const params = await searchParams;
  const recherche = typeof params?.q === "string" ? params.q.trim().toLocaleLowerCase("fr") : "";

  const { data: candidats, error: candidatsError } = await admin
    .from("candidats")
    .select("id, personne_id, numero_dossier, statut, cout_total_formation")
    .order("date_inscription", { ascending: false })
    .limit(1000);

  if (candidatsError) {
    console.error("Liste financière des candidats :", candidatsError);
    throw new Error("Impossible de charger les dossiers financiers.");
  }

  const candidatIds = (candidats || []).map((item) => item.id);
  const personneIds = [...new Set((candidats || []).map((item) => item.personne_id))];
  const [personnesResult, paiementsResult] = await Promise.all([
    personneIds.length ? admin.from("personnes").select("id, nom, prenom, telephone").in("id", personneIds) : Promise.resolve({ data: [], error: null }),
    candidatIds.length ? admin.from("paiements").select("candidat_id, montant").in("candidat_id", candidatIds) : Promise.resolve({ data: [], error: null }),
  ]);

  if (personnesResult.error || paiementsResult.error) {
    console.error("Chargement des informations financières :", personnesResult.error || paiementsResult.error);
    throw new Error("Impossible de calculer les situations financières.");
  }

  const personnes = new Map((personnesResult.data || []).map((item) => [item.id, item]));
  const paiementsParCandidat = new Map();
  for (const paiement of paiementsResult.data || []) {
    paiementsParCandidat.set(paiement.candidat_id, (paiementsParCandidat.get(paiement.candidat_id) || 0) + Number(paiement.montant || 0));
  }

  const liste = (candidats || []).map((candidat) => {
    const personne = personnes.get(candidat.personne_id) || {};
    const total = Number(candidat.cout_total_formation || 0);
    const paye = paiementsParCandidat.get(candidat.id) || 0;
    return { ...candidat, personne, total, paye, solde: total - paye };
  }).filter((item) => {
    if (!recherche) return true;
    return [item.numero_dossier, item.personne.prenom, item.personne.nom, item.personne.telephone]
      .filter(Boolean).join(" ").toLocaleLowerCase("fr").includes(recherche);
  });

  const coutGlobal = liste.reduce((sum, item) => sum + item.total, 0);
  const totalPaye = liste.reduce((sum, item) => sum + item.paye, 0);
  const soldeGlobal = liste.reduce((sum, item) => sum + Math.max(0, item.solde), 0);

  return (
    <div className="space-y-7">
      <section>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#0F766E]">Gestion financière</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#101B35] sm:text-3xl">Paiements des candidats</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Suivez le coût de formation, les versements enregistrés et le solde restant pour chaque candidat.</p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-500">Coût global de formation</p><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><Wallet size={20} /></span></div><p className="mt-3 text-2xl font-bold text-[#101B35]">{formatCurrency(coutGlobal)}</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-500">Total encaissé</p><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><TrendingUp size={20} /></span></div><p className="mt-3 text-2xl font-bold text-[#0F766E]">{formatCurrency(totalPaye)}</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-500">Solde restant global</p><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><CircleDollarSign size={20} /></span></div><p className="mt-3 text-2xl font-bold text-amber-700">{formatCurrency(soldeGlobal)}</p></article>
      </section>

      {params?.created === "1" && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">Le paiement a été enregistré.</p>}
      {params?.erreur === "candidat" && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">Le dossier du candidat est introuvable.</p>}

      <form action="/gerant/paiements" method="GET" className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
        <div className="relative flex-1"><Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input type="search" name="q" defaultValue={recherche} placeholder="Nom, prénom, numéro de dossier ou téléphone..." className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100" /></div>
        <button type="submit" className="rounded-xl bg-[#101B35] px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800">Rechercher</button>
      </form>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-5"><h2 className="font-bold text-[#101B35]">Situation financière par candidat</h2><p className="mt-1 text-xs text-slate-400">{formatNumber(liste.length)} dossier(s) affiché(s).</p></div>
        {liste.length === 0 ? <div className="px-6 py-14 text-center"><Wallet className="mx-auto text-slate-300" size={30} /><h3 className="mt-3 font-semibold text-[#101B35]">Aucun candidat trouvé</h3></div> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[950px] text-left"><thead className="bg-slate-50"><tr className="text-[10px] font-bold uppercase tracking-wider text-slate-500"><th className="px-5 py-4">Candidat</th><th className="px-4 py-4">Dossier</th><th className="px-4 py-4">Coût total</th><th className="px-4 py-4">Total versé</th><th className="px-4 py-4">Solde</th><th className="px-5 py-4 text-right">Historique</th></tr></thead><tbody className="divide-y divide-slate-100">{liste.map((item) => {
            const pourcentage = item.total > 0 ? Math.min(100, Math.max(0, item.paye / item.total * 100)) : 0;
            return <tr key={item.id} className="transition hover:bg-slate-50/70"><td className="px-5 py-4"><p className="text-sm font-semibold text-[#101B35]">{`${item.personne.prenom || ""} ${item.personne.nom || ""}`.trim() || "Candidat"}</p><p className="text-xs text-slate-400">{item.personne.telephone || "Téléphone non renseigné"}</p></td><td className="px-4 py-4 text-sm text-slate-600">{item.numero_dossier}</td><td className="px-4 py-4 text-sm text-slate-600">{formatCurrency(item.total)}</td><td className="px-4 py-4"><p className="text-sm font-semibold text-[#0F766E]">{formatCurrency(item.paye)}</p><div className="mt-2 h-1.5 w-28 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-teal-600" style={{ width: `${pourcentage}%` }} /></div></td><td className="px-4 py-4 text-sm font-semibold text-amber-700">{formatCurrency(item.solde)}</td><td className="px-5 py-4 text-right"><Link href={`/gerant/paiements/${item.id}`} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#1D4ED8] transition hover:bg-blue-50"><Eye size={15} />Détails / paiement</Link></td></tr>;
          })}</tbody></table></div>
        )}
      </section>
    </div>
  );
}
