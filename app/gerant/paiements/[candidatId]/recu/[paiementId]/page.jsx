import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BadgeCheck, Building2, FileText } from "lucide-react";
import { requireGerantPaiements } from "@/features/paiements/server";
import PrintReceiptButton from "@/features/paiements/components/PrintReceiptButton";
import { isUuid } from "@/lib/utils/validation";
import { formatCurrency } from "@/lib/utils/formatters";

export const metadata = { title: "Reçu de paiement" };

function afficherDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Africa/Lome",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

function creerNumeroRecu(payment) {
  const date = new Date(payment.date_paiement || payment.created_at || Date.now());
  const dateCode = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date).replaceAll("-", "");
  return `AD-${dateCode}-${String(payment.id).slice(0, 8).toUpperCase()}`;
}

export default async function RecuPaiementPage({ params }) {
  const { admin } = await requireGerantPaiements();
  const { candidatId, paiementId } = await params;

  if (!isUuid(candidatId) || !isUuid(paiementId)) notFound();

  const { data: candidat, error: candidatError } = await admin
    .from("candidats")
    .select("id, personne_id, numero_dossier, cout_total_formation")
    .eq("id", candidatId)
    .maybeSingle();

  if (candidatError) {
    console.error("Chargement du candidat pour le reçu :", candidatError);
    throw new Error("Impossible de charger les informations du candidat.");
  }
  if (!candidat) notFound();

  const [personneResult, paiementResult, paiementsResult] = await Promise.all([
    admin
      .from("personnes")
      .select("nom, prenom, telephone, email, adresse")
      .eq("id", candidat.personne_id)
      .maybeSingle(),
    admin
      .from("paiements")
      .select("id, candidat_id, montant, date_paiement, reference_paiement, observations, created_at")
      .eq("id", paiementId)
      .eq("candidat_id", candidatId)
      .maybeSingle(),
    admin
      .from("paiements")
      .select("montant")
      .eq("candidat_id", candidatId),
  ]);

  if (personneResult.error || paiementResult.error || paiementsResult.error) {
    console.error(
      "Chargement des données du reçu :",
      personneResult.error || paiementResult.error || paiementsResult.error
    );
    throw new Error("Impossible de préparer le reçu de paiement.");
  }

  const personne = personneResult.data;
  const paiement = paiementResult.data;
  if (!personne || !paiement) notFound();

  const totalFormation = Number(candidat.cout_total_formation || 0);
  const totalPaye = (paiementsResult.data || []).reduce(
    (total, item) => total + Number(item.montant || 0),
    0
  );
  const soldeRestant = Math.max(0, totalFormation - totalPaye);
  const numeroRecu = creerNumeroRecu(paiement);
  const nomCandidat = `${personne.prenom || ""} ${personne.nom || ""}`.trim();

  return (
    <main className="mx-auto w-full max-w-4xl space-y-5">
      <div className="print-hidden flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href={`/gerant/paiements/${candidatId}`}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-[#1D4ED8]"
        >
          <ArrowLeft size={17} /> Retour au dossier financier
        </Link>
        <PrintReceiptButton />
      </div>

      <article className="receipt-print-area overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <header className="border-b-2 border-dashed border-slate-200 px-6 py-8 sm:px-10">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
            <div className="flex min-w-0 flex-col items-start gap-1">
              <Image
                src="/images/logo-autodesk.webp"
                alt="Logo AutoDesk"
                width={250}
                height={82}
                priority
                className="h-14 w-52 object-contain object-left sm:h-16 sm:w-60"
              />
              <p className="pl-1 text-[11px] font-medium text-slate-500">Gestion d'auto-école</p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#0F766E]">Justificatif de règlement</p>
              <h1 className="mt-1 text-3xl font-black tracking-tight text-[#101B35]">REÇU</h1>
              <p className="mt-2 font-mono text-xs text-slate-500">N° {numeroRecu}</p>
              <p className="mt-1 text-xs text-slate-500">Émis le {afficherDate(paiement.created_at || paiement.date_paiement)}</p>
            </div>
          </div>
        </header>

        <div className="space-y-8 px-6 py-8 sm:px-10 sm:py-10">
          <section className="grid gap-6 sm:grid-cols-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Reçu de</p>
              <p className="mt-2 text-lg font-bold text-[#101B35]">{nomCandidat || "Candidat"}</p>
              <p className="mt-1 text-sm text-slate-500">Dossier : {candidat.numero_dossier || "Non renseigné"}</p>
              {personne.telephone && <p className="mt-1 text-sm text-slate-500">Tél. : {personne.telephone}</p>}
              {personne.email && <p className="mt-1 break-all text-sm text-slate-500">{personne.email}</p>}
              {personne.adresse && <p className="mt-1 text-sm text-slate-500">{personne.adresse}</p>}
            </div>
            <div className="sm:text-right">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Statut du versement</p>
              <span className="mt-2 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-bold text-emerald-700">
                <BadgeCheck size={16} /> Paiement enregistré
              </span>
              <p className="mt-4 text-sm text-slate-500">Date du paiement</p>
              <p className="mt-1 font-semibold text-[#101B35]">{afficherDate(paiement.date_paiement)}</p>
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200">
            <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
              <FileText size={16} className="text-slate-500" />
              <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-slate-600">Détail du versement</h2>
            </div>
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <div>
                <p className="text-xs text-slate-500">Montant reçu</p>
                <p className="mt-1 text-2xl font-black text-[#0F766E]">{formatCurrency(paiement.montant)}</p>
              </div>
              <div className="sm:text-right">
                <p className="text-xs text-slate-500">Référence du paiement</p>
                <p className="mt-1 break-all text-sm font-semibold text-[#101B35]">{paiement.reference_paiement || "Non renseignée"}</p>
              </div>
              {paiement.observations && (
                <div className="sm:col-span-2">
                  <p className="text-xs text-slate-500">Observation</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{paiement.observations}</p>
                </div>
              )}
            </div>
          </section>

          <section className="receipt-avoid-break rounded-xl bg-[#F6F8FC] p-5 sm:p-6">
            <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Situation financière après ce versement</h2>
            <div className="mt-5 space-y-4">
              <div className="flex items-center justify-between gap-4 text-sm">
                <span className="text-slate-600">Coût total de la formation</span>
                <strong className="text-[#101B35]">{formatCurrency(totalFormation)}</strong>
              </div>
              <div className="flex items-center justify-between gap-4 text-sm">
                <span className="text-slate-600">Total versé à ce jour</span>
                <strong className="text-[#0F766E]">{formatCurrency(totalPaye)}</strong>
              </div>
              <div className="h-px bg-slate-200" />
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm font-bold text-[#101B35]">Solde restant à payer</span>
                <strong className="text-xl font-black text-amber-700">{formatCurrency(soldeRestant)}</strong>
              </div>
            </div>
          </section>

          <section className="receipt-avoid-break grid gap-10 pt-2 sm:grid-cols-2">
            <div>
              <div className="flex items-center gap-2 text-slate-500"><Building2 size={15} /><span className="text-xs font-semibold">AutoDesk · Reçu généré électroniquement</span></div>
              <p className="mt-2 text-xs leading-5 text-slate-400">Ce document confirme l'enregistrement du versement indiqué ci-dessus dans le dossier financier du candidat.</p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-semibold text-slate-600">Signature et cachet de l'auto-école</p>
              <div className="mt-12 border-t border-slate-300 sm:ml-16" />
            </div>
          </section>
        </div>

        <footer className="border-t border-slate-100 px-6 py-4 text-center text-[10px] text-slate-400 sm:px-10">
          AutoDesk — Document de paiement · Référence {numeroRecu}
        </footer>
      </article>
    </main>
  );
}
