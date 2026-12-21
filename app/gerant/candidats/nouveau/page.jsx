
import Link from "next/link";
import { ArrowLeft, UserPlus } from "lucide-react";
import { creerCandidat } from "@/features/candidats/actions/create";
import { requireGerant } from "@/features/candidats/server";
import { CATEGORIE_PERMIS_OPTIONS, STATUT_DOSSIER_OPTIONS } from "@/features/candidats/constants";

const erreurs = {
  champs: "Veuillez remplir tous les champs obligatoires.",
  email: "Cette adresse e-mail est déjà utilisée ou invalide.",
  montant: "Le coût de formation doit être un nombre positif.",
  date: "La date de naissance est invalide.",
  numero: "Ce numéro de dossier existe déjà.",
  invitation: "Impossible d'envoyer l'invitation à cette adresse.",
  creation: "Une erreur est survenue lors de la création du dossier.",
  technique: "Une erreur technique est survenue. Réessayez.",
  inscription: "Choisis une catégorie de permis et un statut de dossier valides.",
};

const champsStyle =
  "mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#101B35] outline-none transition placeholder:text-slate-400 focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100";

function Champ({
  label,
  name,
  type = "text",
  required = false,
  placeholder,
  min,
  step,
}) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-[#101B35]">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </span>

      <input
        type={type}
        name={name}
        required={required}
        placeholder={placeholder}
        min={min}
        step={step}
        className={champsStyle}
      />
    </label>
  );
}

export default async function NouveauCandidatPage({ searchParams }) {
  await requireGerant();

  const params = await searchParams;
  const messageErreur =
    typeof params?.erreur === "string"
      ? erreurs[params.erreur]
      : null;

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      {/* En-tête */}
      <div>
        <Link
          href="/gerant/candidats"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-[#1D4ED8]"
        >
          <ArrowLeft size={17} />
          Retour aux candidats
        </Link>

        <p className="mt-6 text-xs font-bold uppercase tracking-[0.15em] text-[#0F766E]">
          Gestion administrative
        </p>

        <h1 className="mt-2 text-2xl font-bold text-[#101B35] sm:text-3xl">
          Enregistrer un candidat
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Renseignez les informations personnelles et administratives du candidat.
        </p>
      </div>

      {messageErreur && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          {messageErreur}
        </div>
      )}

      {/* Formulaire */}
      <form
        action={creerCandidat}
        className="space-y-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8"
      >
        <section>
          <h2 className="text-base font-bold text-[#101B35]">
            Informations personnelles
          </h2>

          <p className="mt-1 text-xs text-slate-400">
            Informations d'identification du candidat.
          </p>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <Champ
              label="Nom"
              name="nom"
              required
              placeholder="Ex. : ABALO"
            />

            <Champ
              label="Prénom"
              name="prenom"
              required
              placeholder="Ex. : Kossi"
            />

            <Champ
              label="Date de naissance"
              name="date_naissance"
              type="date"
            />

            <Champ
              label="Téléphone"
              name="telephone"
              type="tel"
              placeholder="Numéro de téléphone"
            />

            <div className="sm:col-span-2">
              <Champ
                label="Adresse e-mail"
                name="email"
                type="email"
                required
                placeholder="candidat@exemple.com"
              />
              <p className="mt-2 text-xs text-slate-400">
                Une invitation sera envoyée à cette adresse pour activer le compte.
              </p>
            </div>

            <div className="sm:col-span-2">
              <label className="block">
                <span className="text-sm font-semibold text-[#101B35]">
                  Adresse postale
                </span>
                <textarea
                  name="adresse"
                  rows={3}
                  placeholder="Adresse du candidat"
                  className={champsStyle}
                />
              </label>
            </div>
          </div>
        </section>

        <div className="border-t border-slate-100" />

        
        <section>
          <h2 className="text-base font-bold text-[#101B35]">
            Informations d'inscription
          </h2>

          <p className="mt-1 text-xs text-slate-400">
            Informations administratives relatives à la formation.
          </p>

          <div className="mt-6 space-y-5">

            {/* Numéro attribué automatiquement */}
            <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
              <p className="text-sm font-semibold text-[#101B35]">
                Numéro de dossier
              </p>

              <p className="mt-1 text-xs leading-5 text-slate-600">
                Un numéro unique sera automatiquement attribué
                au candidat lors de son enregistrement.
              </p>
            </div>

            <label className="block">
              <span className="text-sm font-semibold text-[#101B35]">Catégorie de permis souhaitée <span className="text-red-500">*</span></span>
              <select name="categorie_permis" required defaultValue="" className={champsStyle}>
                <option value="" disabled>Choisir une catégorie</option>
                {CATEGORIE_PERMIS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-[#101B35]">Statut du dossier <span className="text-red-500">*</span></span>
              <select name="statut_dossier" required defaultValue="incomplet" className={champsStyle}>
                {STATUT_DOSSIER_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
              <span className="mt-2 block text-xs text-slate-400">Choisis « Complet » lorsque toutes les pièces ont été vérifiées.</span>
            </label>

            {/* Coût total */}
            <Champ
              label="Coût total de la formation (FCFA)"
              name="cout_total_formation"
              type="number"
              min="0"
              step="0.01"
              placeholder="Ex. : 150000"
            />

            <p className="text-xs leading-5 text-slate-400">
              Indiquez le prix global de la formation.
              Les paiements effectués et le solde restant
              seront suivis séparément.
            </p>

          </div>
        </section>


        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-end">
          <Link
            href="/gerant/candidats"
            className="rounded-xl border border-slate-200 px-5 py-3 text-center text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            Annuler
          </Link>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            <UserPlus size={18} />
            Enregistrer et inviter
          </button>
        </div>
      </form>
    </div>
  );
}
