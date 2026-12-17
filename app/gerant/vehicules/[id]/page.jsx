import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, CarFront, Pencil, Hash, Wrench } from "lucide-react";
import { requireGerantVehicules } from "@/features/vehicules/server";
import { VEHICULE_ERRORS, VEHICULE_STATUSES } from "@/features/vehicules/constants";
import { isUuid } from "@/lib/utils/validation";
import { formatNumber } from "@/lib/utils/formatters";
import StatusBadge from "@/components/ui/StatusBadge";
import VehiculeDeleteButton from "@/features/vehicules/components/VehiculeDeleteButton";

function Information({ icon: Icon, label, value }) {
  return (
    <div className="flex gap-3 py-3">
      <div className="mt-0.5 text-slate-400"><Icon size={18} /></div>
      <div><p className="text-xs text-slate-400">{label}</p><p className="mt-1 text-sm font-medium text-[#101B35]">{value || "Non renseigné"}</p></div>
    </div>
  );
}

export default async function VehiculeDetailPage({ params, searchParams }) {
  const { admin } = await requireGerantVehicules();
  const { id } = await params;
  const query = await searchParams;
  if (!isUuid(id)) notFound();

  const [vehiculeResult, sessionsResult] = await Promise.all([
    admin.from("vehicules").select("id, immatriculation, marque, modele, annee, statut").eq("id", id).maybeSingle(),
    admin.from("seances_conduite").select("id", { count: "exact", head: true }).eq("vehicule_id", id),
  ]);

  if (vehiculeResult.error) {
    console.error("Consultation du véhicule :", vehiculeResult.error);
    throw new Error("Impossible de charger le véhicule.");
  }
  if (sessionsResult.error) {
    console.error("Historique des séances du véhicule :", sessionsResult.error);
    throw new Error("Impossible de charger l'historique du véhicule.");
  }
  if (!vehiculeResult.data) notFound();

  const vehicule = vehiculeResult.data;
  const sessionsCount = sessionsResult.count || 0;
  const status = VEHICULE_STATUSES[vehicule.statut];
  const errorKey = typeof query?.erreur === "string" ? query.erreur : "";
  const errorMessage = VEHICULE_ERRORS[errorKey] || null;

  return (
    <div className="space-y-7">
      <section>
        <Link href="/gerant/vehicules" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#1D4ED8]"><ArrowLeft size={17} />Retour aux véhicules</Link>
        <div className="mt-6 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#0F766E]">Fiche véhicule</p>
            <h1 className="mt-2 text-2xl font-bold text-[#101B35] sm:text-3xl">{vehicule.marque} {vehicule.modele}</h1>
            <p className="mt-2 text-sm text-slate-500">Immatriculation : {vehicule.immatriculation}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href={`/gerant/vehicules/${id}/modifier`} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"><Pencil size={17} />Modifier</Link>
            {sessionsCount === 0 && <VehiculeDeleteButton vehiculeId={id} />}
          </div>
        </div>
      </section>

      {query?.updated === "1" && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">Les informations du véhicule ont été mises à jour.</div>}
      {query?.erreur && errorMessage && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">{errorMessage}</div>}

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">État du véhicule</p>
          <div className="mt-3"><StatusBadge tone={status?.tone}>{status?.label || vehicule.statut}</StatusBadge></div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Séances associées</p>
          <p className="mt-3 text-2xl font-bold text-[#101B35]">{formatNumber(sessionsCount)}</p>
        </div>
      </section>

      {sessionsCount > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm leading-6 text-amber-800">
          Ce véhicule est associé à {sessionsCount} séance(s) de conduite. Pour préserver l'historique, sa suppression est bloquée. Tu peux modifier son statut pour le passer « Hors service ».
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#1D4ED8]"><CarFront size={20} /></div>
          <h2 className="font-bold text-[#101B35]">Informations du véhicule</h2>
        </div>
        <div className="mt-2 grid gap-x-10 sm:grid-cols-2">
          <Information icon={Hash} label="Immatriculation" value={vehicule.immatriculation} />
          <Information icon={CarFront} label="Marque" value={vehicule.marque} />
          <Information icon={CarFront} label="Modèle" value={vehicule.modele} />
          <Information icon={CalendarDays} label="Année de fabrication" value={String(vehicule.annee)} />
          <Information icon={Wrench} label="Statut" value={status?.label || vehicule.statut} />
        </div>
      </section>
    </div>
  );
}
