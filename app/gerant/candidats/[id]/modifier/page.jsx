
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Save } from "lucide-react";

import { requireGerant } from "@/features/candidats/server";
import { modifierCandidat } from "@/features/candidats/actions/update";
import { CANDIDAT_STATUS_OPTIONS, CATEGORIE_PERMIS_OPTIONS, STATUT_DOSSIER_OPTIONS } from "@/features/candidats/constants";

const erreurs = {
  champs: "Le nom, le prénom et l'adresse e-mail sont obligatoires.",
  email: "L'adresse e-mail renseignée est invalide.",
  email_utilise: "Cette adresse e-mail est déjà utilisée par une autre personne.",
  email_auth: "Impossible de modifier l'adresse e-mail du compte candidat.",
  compte: "Le compte d'authentification du candidat est introuvable.",
  donnees: "Vérifie le statut et le coût de formation.",
  cout_inferieur_paiements: "Le coût total ne peut pas être inférieur au montant déjà versé par ce candidat.",
  date: "La date de naissance est invalide.",
  modification: "Une erreur est survenue pendant la modification.",
  technique: "Une erreur technique est survenue.",
};



const inputStyle =
  "mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#101B35] outline-none transition focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100";

function Champ({
  label,
  name,
  type = "text",
  required = false,
  defaultValue = "",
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
        defaultValue={defaultValue || ""}
        placeholder={placeholder}
        min={min}
        step={step}
        className={inputStyle}
      />
    </label>
  );
}

export default async function ModifierCandidatPage({ params, searchParams }) {
  const { admin } = await requireGerant();

  const { id } = await params;
  const query = await searchParams;

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    notFound();
  }

  const { data: candidat, error: candidatError } = await admin
    .from("candidats")
    .select("id, personne_id, numero_dossier, statut, cout_total_formation, categorie_permis, statut_dossier")
    .eq("id", id)
    .maybeSingle();

  if (candidatError) {
    console.error(candidatError);
    throw new Error("Impossible de charger le dossier.");
  }

  if (!candidat) notFound();

  const { data: personne, error: personneError } = await admin
    .from("personnes")
    .select("nom, prenom, date_naissance, telephone, email, adresse")
    .eq("id", candidat.personne_id)
    .single();

  if (personneError || !personne) {
    console.error(personneError);
    throw new Error("Impossible de charger les informations personnelles.");
  }

  const messageErreur =
    typeof query?.erreur === "string"
      ? erreurs[query.erreur]
      : null;

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <section>
        <Link
          href={`/gerant/candidats/${id}`}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#1D4ED8]"
        >
          <ArrowLeft size={17} />
          Retour au dossier
        </Link>

        <p className="mt-6 text-xs font-bold uppercase tracking-[0.15em] text-[#0F766E]">
          Gestion administrative
        </p>

        <h1 className="mt-2 text-2xl font-bold text-[#101B35] sm:text-3xl">
          Modifier le candidat
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Dossier : {candidat.numero_dossier}
        </p>
      </section>

      {messageErreur && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          {messageErreur}
        </div>
      )}

      <form
        action={modifierCandidat}
        className="space-y-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8"
      >
        <input type="hidden" name="candidatId" value={id} />

        <section>
          <h2 className="font-bold text-[#101B35]">
            Informations personnelles
          </h2>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <Champ
              label="Nom"
              name="nom"
              required
              defaultValue={personne.nom}
            />

            <Champ
              label="Prénom"
              name="prenom"
              required
              defaultValue={personne.prenom}
            />

            <Champ
              label="Date de naissance"
              name="date_naissance"
              type="date"
              defaultValue={personne.date_naissance}
            />

            <Champ
              label="Téléphone"
              name="telephone"
              type="tel"
              defaultValue={personne.telephone}
            />

            <div className="sm:col-span-2">
              <Champ
                label="Adresse e-mail"
                name="email"
                type="email"
                required
                defaultValue={personne.email}
              />

              <p className="mt-2 text-xs leading-5 text-slate-400">
                Cette adresse sert également à la connexion du candidat.
                Sa modification changera immédiatement son adresse de connexion.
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
                  defaultValue={personne.adresse || ""}
                  className={inputStyle}
                />
              </label>
            </div>
          </div>
        </section>

        <div className="border-t border-slate-100" />

        <section>
          <h2 className="font-bold text-[#101B35]">
            Informations de formation
          </h2>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <label className="block">
              <span className="text-sm font-semibold text-[#101B35]">Catégorie de permis</span>
              <select name="categorie_permis" defaultValue={candidat.categorie_permis || ""} className={inputStyle} required>
                <option value="" disabled>Choisir une catégorie</option>
                {CATEGORIE_PERMIS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-[#101B35]">Statut du dossier</span>
              <select name="statut_dossier" defaultValue={candidat.statut_dossier || "incomplet"} className={inputStyle} required>
                {STATUT_DOSSIER_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>

            <Champ
              label="Coût total de formation (FCFA)"
              name="cout_total_formation"
              type="number"
              min="0"
              step="0.01"
              required
              defaultValue={candidat.cout_total_formation}
            />

            <label className="block">
              <span className="text-sm font-semibold text-[#101B35]">
                Statut de formation
              </span>

              <select
                name="statut"
                defaultValue={candidat.statut}
                className={inputStyle}
                required
              >
                {CANDIDAT_STATUS_OPTIONS.map((statut) => (
                  <option key={statut.value} value={statut.value}>
                    {statut.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-end">
          <Link
            href={`/gerant/candidats/${id}`}
            className="rounded-xl border border-slate-200 px-5 py-3 text-center text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            Annuler
          </Link>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Save size={17} />
            Enregistrer les modifications
          </button>
        </div>
      </form>
    </div>
  );
}
