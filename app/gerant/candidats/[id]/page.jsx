
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  UserRound,
  Mail,
  Phone,
  MapPin,
  CalendarDays,
  Wallet,
  FileText,
  Pencil,
  CheckCircle2,
} from "lucide-react";

import { requireGerant } from "@/features/candidats/server";
import CandidatDeleteButton from "@/features/candidats/components/CandidatDeleteButton";
import { formatLongDate as dateFr, formatCurrency as montantFCFA } from "@/lib/utils/formatters";

import { CANDIDAT_STATUS_PRESENTATION as statuts, STATUT_DOSSIER_PRESENTATION } from "@/features/candidats/constants";

function Information({ icon: Icon, label, value }) {
  return (
    <div className="flex gap-3 py-3">
      <div className="mt-0.5 text-slate-400">
        <Icon size={18} />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-slate-400">{label}</p>
        <p className="mt-1 break-words text-sm font-medium text-[#101B35]">
          {value || "Non renseigné"}
        </p>
      </div>
    </div>
  );
}

export default async function CandidatDetailPage({ params, searchParams }) {
  const { admin } = await requireGerant();

  const { id } = await params;
  const query = await searchParams;

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    notFound();
  }

  const { data: candidat, error: candidatError } = await admin
    .from("candidats")
    .select(`
      id,
      personne_id,
      numero_dossier,
      date_inscription,
      statut,
      cout_total_formation,
      categorie_permis,
      statut_dossier,
      personnes!fk_candidats_personne (
        nom,
        prenom,
        date_naissance,
        telephone,
        email,
        adresse
      )
    `)
    .eq("id", id)
    .maybeSingle();

  if (candidatError) {
    console.error("Erreur de consultation du candidat :", candidatError);
    throw new Error("Impossible de charger le dossier du candidat.");
  }

  if (!candidat) notFound();

  const { data: profil, error: profilError } = await admin
    .from("profils")
    .select("id, actif")
    .eq("personne_id", candidat.personne_id)
    .eq("role", "candidat")
    .maybeSingle();

  if (profilError) {
    console.error("Erreur de consultation du compte :", profilError);
    throw new Error("Impossible de charger l'état du compte.");
  }

  const { data: paiements, error: paiementError } = await admin
    .from("paiements")
    .select("montant")
    .eq("candidat_id", id);

  if (paiementError) {
    console.error("Erreur de consultation des paiements :", paiementError);
    throw new Error("Impossible de calculer la situation financière.");
  }

  const personne = candidat.personnes || {};
  const totalFormation = Number(candidat.cout_total_formation || 0);
  const totalPaye = (paiements || []).reduce(
    (total, paiement) => total + Number(paiement.montant || 0),
    0
  );
  const solde = totalFormation - totalPaye;

  const statut = statuts[candidat.statut] || {
    label: candidat.statut,
    className: "bg-slate-100 text-slate-600",
  };

  const erreurs = {
    suppression_donnees: "La suppression des données du candidat a échoué. Aucune suppression partielle de son historique n'a été validée.",
    suppression_relation: "Cette personne est également enregistrée comme moniteur. Sépare les deux dossiers avant de supprimer cette fiche.",
  };

  const messageErreur = typeof query?.erreur === "string" ? erreurs[query.erreur] : null;

  return (
    <div className="space-y-7">
      {/* Navigation et titre */}
      <section>
        <Link
          href="/gerant/candidats"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#1D4ED8]"
        >
          <ArrowLeft size={17} />
          Retour aux candidats
        </Link>

        <div className="mt-6 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#0F766E]">
              Dossier candidat
            </p>

            <h1 className="mt-2 text-2xl font-bold text-[#101B35] sm:text-3xl">
              {personne.prenom} {personne.nom}
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Référence : {candidat.numero_dossier}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href={`/gerant/candidats/${id}/modifier`}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Pencil size={17} />
              Modifier le dossier
            </Link>
            <Link
              href={`/gerant/paiements/${id}`}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-[#101B35] hover:bg-slate-50"
            >
              <Wallet size={17} />
              Gérer les paiements
            </Link>

            <CandidatDeleteButton candidatId={id} />
          </div>
        </div>
      </section>



      {messageErreur && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
          {messageErreur}
        </div>
      )}

      {/* Messages de confirmation */}
      {query?.updated === "1" && (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">
          <CheckCircle2 size={19} />
          Les informations du candidat ont été mises à jour.
        </div>
      )}

      {/* Statut administratif et compte */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Statut de formation</p>
          <span className={`mt-3 inline-flex rounded-full px-3 py-1.5 text-xs font-semibold ${statut.className}`}>
            {statut.label}
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Accès au compte</p>
          <span
            className={`mt-3 inline-flex rounded-full px-3 py-1.5 text-xs font-semibold ${
              profil?.actif
                ? "bg-emerald-50 text-emerald-700"
                : "bg-red-50 text-red-700"
            }`}
          >
            {profil ? (profil.actif ? "Compte actif" : "Compte désactivé") : "Aucun compte associé"}
          </span>
        </div>
      </section>

      {/* Situation financière */}
      <section>
        <h2 className="mb-4 text-base font-bold text-[#101B35]">
          Situation financière
        </h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs text-slate-500">Coût total de formation</p>
            <p className="mt-3 text-xl font-bold text-[#101B35]">
              {montantFCFA(totalFormation)}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs text-slate-500">Total payé</p>
            <p className="mt-3 text-xl font-bold text-[#0F766E]">
              {montantFCFA(totalPaye)}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs text-slate-500">Solde restant</p>
            <p className={`mt-3 text-xl font-bold ${solde > 0 ? "text-amber-600" : "text-[#0F766E]"}`}>
              {montantFCFA(solde)}
            </p>
          </div>
        </div>
      </section>

      {/* Informations personnelles */}
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#1D4ED8]">
              <UserRound size={20} />
            </div>

            <h2 className="font-bold text-[#101B35]">
              Informations personnelles
            </h2>
          </div>

          <div className="divide-y divide-slate-100">
            <Information
              icon={UserRound}
              label="Nom complet"
              value={`${personne.prenom || ""} ${personne.nom || ""}`.trim()}
            />
            <Information
              icon={CalendarDays}
              label="Date de naissance"
              value={dateFr(personne.date_naissance)}
            />
            <Information
              icon={Phone}
              label="Téléphone"
              value={personne.telephone}
            />
            <Information
              icon={Mail}
              label="Adresse e-mail"
              value={personne.email}
            />
            <Information
              icon={MapPin}
              label="Adresse postale"
              value={personne.adresse}
            />
          </div>
        </div>

        {/* Informations d'inscription */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-[#0F766E]">
              <FileText size={20} />
            </div>

            <h2 className="font-bold text-[#101B35]">
              Informations d'inscription
            </h2>
          </div>

          <div className="divide-y divide-slate-100">
            <Information
              icon={FileText}
              label="Numéro de dossier"
              value={candidat.numero_dossier}
            />
            <Information
              icon={CalendarDays}
              label="Date d'inscription"
              value={dateFr(candidat.date_inscription)}
            />
            <Information
              icon={FileText}
              label="Catégorie de permis"
              value={candidat.categorie_permis || "Non renseignée"}
            />
            <Information
              icon={FileText}
              label="Statut du dossier"
              value={STATUT_DOSSIER_PRESENTATION[candidat.statut_dossier]?.label || "Incomplet"}
            />
            <Information
              icon={Wallet}
              label="Coût total"
              value={montantFCFA(totalFormation)}
            />
            <Information
              icon={Wallet}
              label="Nombre de paiements"
              value={String((paiements || []).length)}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
