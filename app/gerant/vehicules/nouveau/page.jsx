import Link from "next/link";
import { ArrowLeft, CarFront } from "lucide-react";
import { requireGerantVehicules } from "@/features/vehicules/server";
import { creerVehicule } from "@/features/vehicules/actions/create";
import { VEHICULE_ERRORS, VEHICULE_STATUS_OPTIONS, VEHICLE_YEAR_MIN } from "@/features/vehicules/constants";
import FormField from "@/components/forms/FormField";
import PageHeading from "@/components/ui/PageHeading";

export default async function NouveauVehiculePage({ searchParams }) {
  await requireGerantVehicules();
  const params = await searchParams;
  const errorKey = typeof params?.erreur === "string" ? params.erreur : "";
  const errorMessage = VEHICULE_ERRORS[errorKey] || null;
  const currentYear = new Date().getFullYear();

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <PageHeading
        backLink={<Link href="/gerant/vehicules" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#1D4ED8]"><ArrowLeft size={17} />Retour aux véhicules</Link>}
        eyebrow="Gestion administrative"
        title="Enregistrer un véhicule"
        description="Ajoute un véhicule au parc automobile de ton auto-école."
      />

      {errorMessage && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">{errorMessage}</div>}

      <form action={creerVehicule} className="space-y-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <section>
          <h2 className="text-base font-bold text-[#101B35]">Identification du véhicule</h2>
          <p className="mt-1 text-xs text-slate-400">Informations inscrites sur les documents du véhicule.</p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <FormField label="Immatriculation" name="immatriculation" required placeholder="Ex. : TG 1234 AB" />
            <FormField label="Marque" name="marque" required placeholder="Ex. : Toyota" />
            <FormField label="Modèle" name="modele" required placeholder="Ex. : Yaris" />
            <FormField label="Année de fabrication" name="annee" type="number" required min={VEHICLE_YEAR_MIN} max={currentYear + 1} placeholder={String(currentYear)} />
          </div>
        </section>

        <div className="border-t border-slate-100" />

        <section>
          <h2 className="text-base font-bold text-[#101B35]">État du véhicule</h2>
          <div className="mt-6">
            <FormField label="Statut" name="statut" as="select" defaultValue="disponible">
              {VEHICULE_STATUS_OPTIONS.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
            </FormField>
            <p className="mt-2 text-xs text-slate-400">Un véhicule en maintenance ou hors service ne doit pas être affecté à une nouvelle séance.</p>
          </div>
        </section>

        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-end">
          <Link href="/gerant/vehicules" className="rounded-xl border border-slate-200 px-5 py-3 text-center text-sm font-semibold text-slate-600 hover:bg-slate-50">Annuler</Link>
          <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"><CarFront size={18} />Enregistrer le véhicule</button>
        </div>
      </form>
    </div>
  );
}
