import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Save } from "lucide-react";

import { requireGerant } from "@/features/moniteurs/server";
import { modifierMoniteur } from "@/features/moniteurs/actions/update";
import { isUuid } from "@/lib/utils/validation";
import { MONITEUR_ERRORS } from "@/features/moniteurs/constants";
import FormField from "@/components/forms/FormField";
import PageHeading from "@/components/ui/PageHeading";

export default async function ModifierMoniteurPage({ params, searchParams }) {
  const { admin } = await requireGerant();
  const { id } = await params;
  const query = await searchParams;

  if (!isUuid(id)) notFound();

  const { data: moniteur, error } = await admin
    .from("moniteurs")
    .select("id, personne_id, numero_matricule, date_embauche, specialite")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Chargement moniteur à modifier :", error);
    throw new Error("Impossible de charger le dossier du moniteur.");
  }
  if (!moniteur) notFound();

  const { data: personne, error: personError } = await admin
    .from("personnes")
    .select("nom, prenom, date_naissance, telephone, email, adresse")
    .eq("id", moniteur.personne_id)
    .single();

  if (personError || !personne) {
    console.error(personError);
    throw new Error("Impossible de charger les informations personnelles.");
  }

  const errorKey = typeof query?.erreur === "string" ? query.erreur : "";
  const errorMessage = MONITEUR_ERRORS[errorKey] || null;

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <PageHeading
        backLink={
          <Link
            href={`/gerant/moniteurs/${id}`}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#1D4ED8]"
          >
            <ArrowLeft size={17} />
            Retour au dossier
          </Link>
        }
        eyebrow="Gestion administrative"
        title="Modifier le moniteur"
        description={`Matricule : ${moniteur.numero_matricule}`}
      />

      {errorMessage && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      <form action={modifierMoniteur} className="space-y-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <input type="hidden" name="moniteurId" value={id} />

        <section>
          <h2 className="font-bold text-[#101B35]">Informations personnelles</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <FormField label="Nom" name="nom" required defaultValue={personne.nom} />
            <FormField label="Prénom" name="prenom" required defaultValue={personne.prenom} />
            <FormField label="Date de naissance" name="date_naissance" type="date" defaultValue={personne.date_naissance} />
            <FormField label="Téléphone" name="telephone" type="tel" defaultValue={personne.telephone} />
            <div className="sm:col-span-2">
              <FormField
                label="Adresse e-mail"
                name="email"
                type="email"
                required
                defaultValue={personne.email}
                hint="La modification de cette adresse met également à jour l'adresse de connexion du moniteur."
              />
            </div>
            <div className="sm:col-span-2">
              <FormField
                label="Adresse postale"
                name="adresse"
                as="textarea"
                rows={3}
                defaultValue={personne.adresse}
              />
            </div>
          </div>
        </section>

        <div className="border-t border-slate-100" />

        <section>
          <h2 className="font-bold text-[#101B35]">Informations professionnelles</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <FormField label="Date d'embauche" name="date_embauche" type="date" defaultValue={moniteur.date_embauche} />
            <FormField label="Spécialité" name="specialite" defaultValue={moniteur.specialite} placeholder="Ex. : Enseignement de la conduite" />
          </div>
        </section>

        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-end">
          <Link
            href={`/gerant/moniteurs/${id}`}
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
