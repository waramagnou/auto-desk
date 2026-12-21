import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Wallet, ReceiptText, PlusCircle, CalendarDays, FileDown } from "lucide-react";
import { requireGerantPaiements } from "@/features/paiements/server";
import { enregistrerPaiement } from "@/features/paiements/actions/create";
import { PAIEMENT_ERRORS } from "@/features/paiements/constants";
import { isUuid } from "@/lib/utils/validation";
import { formatCurrency, formatNumber } from "@/lib/utils/formatters";

function dateDuJourLome() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function afficherDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Africa/Lome",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

export default async function PaiementsCandidatPage({ params, searchParams }) {
  const { admin } = await requireGerantPaiements();
  const { candidatId } = await params;
  const query = await searchParams;
  if (!isUuid(candidatId)) notFound();

  const { data: candidat, error: candidatError } = await admin
    .from("candidats")
    .select("id, personne_id, numero_dossier, statut, cout_total_formation")
    .eq("id", candidatId)
    .maybeSingle();

  if (candidatError) {
    console.error("Dossier financier du candidat :", candidatError);
    throw new Error("Impossible de charger le dossier financier.");
  }
  if (!candidat) notFound();

  const [personneResult, paiementsResult] = await Promise.all([
    admin.from("personnes").select("nom, prenom, telephone, email").eq("id", candidat.personne_id).maybeSingle(),
    admin.from("paiements").select("id, montant, date_paiement, reference_paiement, observations, created_at").eq("candidat_id", candidatId).order("date_paiement", { ascending: false }).order("created_at", { ascending: false }),
  ]);

  if (personneResult.error || paiementsResult.error) {
    console.error("Historique financier du candidat :", personneResult.error || paiementsResult.error);
    throw new Error("Impossible de charger l'historique des paiements.");
  }

  const personne = personneResult.data || {};
  const paiements = paiementsResult.data || [];
  const coutTotal = Number(candidat.cout_total_formation || 0);
  const totalPaye = paiements.reduce((sum, item) => sum + Number(item.montant || 0), 0);
  const solde = coutTotal - totalPaye;
  const messageErreur = typeof query?.erreur === "string" ? PAIEMENT_ERRORS[query.erreur] : null;

  return (
    <div className="space-y-7">
      <section>
        <Link href="/gerant/paiements" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#1D4ED8]"><ArrowLeft size={17} />Retour aux paiements</Link>
        <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#0F766E]">Dossier financier · {candidat.numero_dossier}</p>
            <h1 className="mt-2 text-2xl font-bold text-[#101B35] sm:text-3xl">{`${personne.prenom || ""} ${personne.nom || ""}`.trim()}</h1>
            <p className="mt-2 text-sm text-slate-500">{personne.telephone || "Téléphone non renseigné"} {personne.email ? `· ${personne.email}` : ""}</p>
          </div>
          <Link href={`/gerant/candidats/${candidatId}`} className="text-sm font-semibold text-[#1D4ED8] hover:text-blue-800">Ouvrir le dossier candidat</Link>
        </div>
      </section>

      {query?.created === "1" && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">Le versement a été enregistré avec succès.</p>}
      {messageErreur && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm leading-6 text-red-700">{messageErreur}</div>}

      <section className="grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Coût total de formation</p><p className="mt-3 text-2xl font-bold text-[#101B35]">{formatCurrency(coutTotal)}</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Total versé</p><p className="mt-3 text-2xl font-bold text-[#0F766E]">{formatCurrency(totalPaye)}</p><p className="mt-1 text-xs text-slate-400">{formatNumber(paiements.length)} versement(s)</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Solde restant</p><p className={`mt-3 text-2xl font-bold ${solde > 0 ? "text-amber-700" : "text-[#0F766E]"}`}>{formatCurrency(solde)}</p><p className="mt-1 text-xs text-slate-400">Calculé automatiquement</p></article>
      </section>

      {coutTotal > 0 && <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold text-[#101B35]">Progression du paiement</p><p className="text-sm font-bold text-[#0F766E]">{Math.min(100, Math.max(0, totalPaye / coutTotal * 100)).toFixed(0)} %</p></div><div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-teal-600" style={{ width: `${Math.min(100, Math.max(0, totalPaye / coutTotal * 100))}%` }} /></div></section>}

      {solde > 0 ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#1D4ED8]"><PlusCircle size={22} /></div><div><h2 className="font-bold text-[#101B35]">Enregistrer un versement</h2><p className="mt-1 text-xs text-slate-400">Saisie manuelle réservée à l'administrateur. Maximum autorisé : {formatCurrency(solde)}.</p></div></div>
          <form action={enregistrerPaiement} className="mt-6 space-y-5">
            <input type="hidden" name="candidatId" value={candidatId} />
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block"><span className="text-sm font-semibold text-[#101B35]">Montant versé (FCFA) <span className="text-red-500">*</span></span><input type="number" name="montant" min="1" max={Math.floor(solde)} step="1" required placeholder="Ex. : 25000" className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#101B35] outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100" /></label>
              <label className="block"><span className="text-sm font-semibold text-[#101B35]">Date du paiement <span className="text-red-500">*</span></span><input type="date" name="datePaiement" required defaultValue={dateDuJourLome()} max={dateDuJourLome()} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#101B35] outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100" /></label>
              <label className="block sm:col-span-2"><span className="text-sm font-semibold text-[#101B35]">Référence du paiement (facultatif)</span><input type="text" name="referencePaiement" maxLength={100} placeholder="N° reçu, référence de transfert..." className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#101B35] outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100" /></label>
              <label className="block sm:col-span-2"><span className="text-sm font-semibold text-[#101B35]">Observation (facultatif)</span><textarea name="observations" rows={2} maxLength={2000} placeholder="Commentaire concernant le versement..." className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#101B35] outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100" /></label>
            </div>
            <div className="flex justify-end"><button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"><Wallet size={18} />Enregistrer le paiement</button></div>
          </form>
        </section>
      ) : (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">La formation est entièrement réglée. Aucun versement supplémentaire ne peut être enregistré.</div>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-5"><h2 className="font-bold text-[#101B35]">Historique des paiements</h2><p className="mt-1 text-xs text-slate-400">Les versements sont conservés individuellement.</p></div>
        {paiements.length === 0 ? <div className="px-6 py-14 text-center"><ReceiptText className="mx-auto text-slate-300" size={30} /><h3 className="mt-3 font-semibold text-[#101B35]">Aucun paiement enregistré</h3><p className="mt-2 text-sm text-slate-500">Les versements saisis apparaîtront dans cet historique.</p></div> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left"><thead className="bg-slate-50"><tr className="text-[10px] font-bold uppercase tracking-wider text-slate-500"><th className="px-5 py-4">Date</th><th className="px-4 py-4">Montant</th><th className="px-4 py-4">Référence</th><th className="px-5 py-4">Observation</th><th className="px-5 py-4 text-right">Reçu</th></tr></thead><tbody className="divide-y divide-slate-100">{paiements.map((paiement) => <tr key={paiement.id}><td className="px-5 py-4 text-sm text-slate-600"><span className="inline-flex items-center gap-2"><CalendarDays size={15} className="text-slate-400" />{afficherDate(paiement.date_paiement)}</span></td><td className="px-4 py-4 text-sm font-bold text-[#0F766E]">{formatCurrency(paiement.montant)}</td><td className="px-4 py-4 text-sm text-slate-600">{paiement.reference_paiement || "—"}</td><td className="px-5 py-4 text-sm text-slate-500">{paiement.observations || "—"}</td><td className="px-5 py-4 text-right"><Link href={`/gerant/paiements/${candidatId}/recu/${paiement.id}`} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#1D4ED8] hover:bg-blue-50"><FileDown size={14} />Voir le reçu</Link></td></tr>)}</tbody></table></div>
        )}
      </section>
    </div>
  );
}
