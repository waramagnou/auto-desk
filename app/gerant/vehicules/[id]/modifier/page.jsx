import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Save } from "lucide-react";
import { requireGerantVehicules } from "@/features/vehicules/server";
import { modifierVehicule } from "@/features/vehicules/actions/update";
import { VEHICULE_ERRORS, VEHICULE_STATUS_OPTIONS, VEHICLE_YEAR_MIN } from "@/features/vehicules/constants";
import { isUuid } from "@/lib/utils/validation";
import FormField from "@/components/forms/FormField";
import PageHeading from "@/components/ui/PageHeading";

export default async function ModifierVehiculePage({ params, searchParams }) {
  const { admin } = await requireGerantVehicules();
  const { id } = await params;
  const query = await searchParams;
  if (!isUuid(id)) notFound();

  const { data: vehicule, error } = await admin
    .from("vehicules")
    .select("id, immatriculation, marque, modele, annee, statut")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Chargement du véhicule à modifier :", error);
    throw new Error("Impossible de charger le véhicule.");
  }
  if (!vehicule) notFound();

  const errorKey = typeof query?.erreur === "string" ? query.erreur : "";
  const errorMessage = VEHICULE_ERRORS[errorKey] || null;
  const currentYear = new Date().getFullYear();

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <PageHeading
        backLink={<Link href={`/gerant/vehicules/${id}`} className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#1D4ED8]"><ArrowLeft size={17} />Retour au véhicule</Link>}
        eyebrow="Gestion administrative"
        title="Modifier le véhicule"
        description={`Immatriculation : ${vehicule.immatriculation}`}
      />
      {errorMessage && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">{errorMessage}</div>}

      <form action={modifierVehicule} className="space-y-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <input type="hidden" name="vehiculeId" value={id} />
        <section>
          <h2 className="font-bold text-[#101B35]">Identification du véhicule</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <FormField label="Immatriculation" name="immatriculation" required defaultValue={vehicule.immatriculation} />
            <FormField label="Marque" name="marque" required defaultValue={vehicule.marque} />
            <FormField label="Modèle" name="modele" required defaultValue={vehicule.modele} />
            <FormField label="Année de fabrication" name="annee" type="number" required min={VEHICLE_YEAR_MIN} max={currentYear + 1} defaultValue={vehicule.annee} />
          </div>
        </section>
        <div className="border-t border-slate-100" />
        <section>
          <h2 className="font-bold text-[#101B35]">État du véhicule</h2>
          <div className="mt-6">
            <FormField label="Statut" name="statut" as="select" defaultValue={vehicule.statut}>
              {VEHICULE_STATUS_OPTIONS.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
            </FormField>
          </div>
        </section>
        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-end">
          <Link href={`/gerant/vehicules/${id}`} className="rounded-xl border border-slate-200 px-5 py-3 text-center text-sm font-semibold text-slate-600 hover:bg-slate-50">Annuler</Link>
          <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700"><Save size={17} />Enregistrer les modifications</button>
        </div>
      </form>
    </div>
  );
}
