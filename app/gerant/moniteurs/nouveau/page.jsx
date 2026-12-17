import Link from "next/link";
import { ArrowLeft, UserPlus } from "lucide-react";
import { requireGerant } from "@/features/moniteurs/server";
import { creerMoniteur } from "@/features/moniteurs/actions/create";
import FormField from "@/components/forms/FormField";
import PageHeading from "@/components/ui/PageHeading";
import { MONITEUR_ERRORS } from "@/features/moniteurs/constants";

export default async function NouveauMoniteurPage({ searchParams }) {
  await requireGerant();
  const params = await searchParams;
  const errorKey = typeof params?.erreur === "string" ? params.erreur : "";
  const errorMessage = MONITEUR_ERRORS[errorKey] || null;

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <PageHeading
        backLink={
          <Link
            href="/gerant/moniteurs"
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-[#1D4ED8]"
          >
            <ArrowLeft size={17} />
            Retour aux moniteurs
          </Link>
        }
        eyebrow="Gestion administrative"
        title="Enregistrer un moniteur"
        description="Crée le dossier professionnel et envoie une invitation pour activer son accès à AutoDesk."
      />

      {errorMessage && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      <form action={creerMoniteur} className="space-y-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <section>
          <h2 className="text-base font-bold text-[#101B35]">Informations personnelles</h2>
          <p className="mt-1 text-xs text-slate-400">Coordonnées et identité du moniteur.</p>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <FormField label="Nom" name="nom" required placeholder="Ex. : ABALO" />
            <FormField label="Prénom" name="prenom" required placeholder="Ex. : Kossi" />
            <FormField label="Date de naissance" name="date_naissance" type="date" />
            <FormField label="Téléphone" name="telephone" type="tel" placeholder="Numéro de téléphone" />
            <div className="sm:col-span-2">
              <FormField
                label="Adresse e-mail"
                name="email"
                type="email"
                required
                placeholder="moniteur@exemple.com"
                hint="Une invitation sera envoyée à cette adresse pour définir son mot de passe."
              />
            </div>
            <div className="sm:col-span-2">
              <FormField
                label="Adresse postale"
                name="adresse"
                as="textarea"
                rows={3}
                placeholder="Adresse du moniteur"
              />
            </div>
          </div>
        </section>

        <div className="border-t border-slate-100" />

        <section>
          <h2 className="text-base font-bold text-[#101B35]">Informations professionnelles</h2>
          <p className="mt-1 text-xs text-slate-400">
            Le matricule est généré automatiquement par AutoDesk.
          </p>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <FormField
              label="Date d'embauche"
              name="date_embauche"
              type="date"
              defaultValue={new Date().toISOString().slice(0, 10)}
            />
            <FormField
              label="Spécialité"
              name="specialite"
              placeholder="Ex. : Enseignement de la conduite"
            />
          </div>
        </section>

        <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
          <p className="text-sm font-semibold text-[#101B35]">Numéro de matricule</p>
          <p className="mt-1 text-xs leading-5 text-slate-600">
            Un numéro unique sera attribué automatiquement après l'enregistrement.
          </p>
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-end">
          <Link
            href="/gerant/moniteurs"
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
