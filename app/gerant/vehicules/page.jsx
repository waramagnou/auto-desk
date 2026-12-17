import Link from "next/link";
import { Plus, Search, CarFront, Eye } from "lucide-react";
import { requireGerantVehicules } from "@/features/vehicules/server";
import { VEHICULE_STATUSES } from "@/features/vehicules/constants";
import { formatNumber } from "@/lib/utils/formatters";
import StatusBadge from "@/components/ui/StatusBadge";
import PageHeading from "@/components/ui/PageHeading";

export default async function VehiculesPage({ searchParams }) {
  const { admin } = await requireGerantVehicules();
  const params = await searchParams;
  const recherche = typeof params?.q === "string" ? params.q.trim() : "";
  const filtreStatut = typeof params?.statut === "string" ? params.statut : "";

  const { data: vehicules, error } = await admin
    .from("vehicules")
    .select("id, immatriculation, marque, modele, annee, statut")
    .order("immatriculation", { ascending: true })
    .limit(500);

  if (error) {
    console.error("Chargement des véhicules :", error);
    throw new Error("Impossible de charger les véhicules. Vérifie les autorisations Supabase.");
  }

  const records = vehicules || [];
  const query = recherche.toLocaleLowerCase("fr");
  const filtered = records.filter((vehicule) => {
    const content = [vehicule.immatriculation, vehicule.marque, vehicule.modele, String(vehicule.annee)]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase("fr");

    if (query && !content.includes(query)) return false;
    if (filtreStatut && Object.hasOwn(VEHICULE_STATUSES, filtreStatut) && vehicule.statut !== filtreStatut) return false;
    return true;
  });

  const disponibles = records.filter((item) => item.statut === "disponible").length;
  const maintenance = records.filter((item) => item.statut === "en_maintenance").length;
  const horsService = records.filter((item) => item.statut === "hors_service").length;

  return (
    <div className="space-y-7">
      <PageHeading
        eyebrow="Administration"
        title="Gestion des véhicules"
        description="Gérez le parc automobile et suivez la disponibilité des véhicules de votre auto-école."
        action={
          <Link
            href="/gerant/vehicules/nouveau"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            <Plus size={18} />
            Nouveau véhicule
          </Link>
        }
      />

      {params?.created === "1" && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">
          Le véhicule a été enregistré.
        </div>
      )}
      {params?.deleted === "1" && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">
          Le véhicule a été supprimé.
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#1D4ED8]"><CarFront size={21} /></div>
          <p className="mt-4 text-sm text-slate-500">Total des véhicules</p>
          <p className="mt-1 text-2xl font-bold text-[#101B35]">{formatNumber(records.length)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <StatusBadge tone="green">Disponibles</StatusBadge>
          <p className="mt-4 text-2xl font-bold text-[#101B35]">{formatNumber(disponibles)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <StatusBadge tone="amber">En maintenance</StatusBadge>
          <p className="mt-4 text-2xl font-bold text-[#101B35]">{formatNumber(maintenance)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <StatusBadge tone="red">Hors service</StatusBadge>
          <p className="mt-4 text-2xl font-bold text-[#101B35]">{formatNumber(horsService)}</p>
        </div>
      </section>

      <form action="/gerant/vehicules" method="GET" className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            name="q"
            defaultValue={recherche}
            placeholder="Immatriculation, marque ou modèle..."
            className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100"
          />
        </div>
        <select name="statut" defaultValue={filtreStatut} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 outline-none focus:border-[#1D4ED8]">
          <option value="">Tous les états</option>
          {Object.entries(VEHICULE_STATUSES).map(([value, status]) => (
            <option key={value} value={value}>{status.label}</option>
          ))}
        </select>
        <button type="submit" className="rounded-xl bg-[#101B35] px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800">Rechercher</button>
      </form>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-5">
          <h2 className="font-bold text-[#101B35]">Parc automobile</h2>
          <p className="mt-1 text-xs text-slate-400">Liste des véhicules enregistrés dans l'auto-école.</p>
        </div>

        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-50 text-slate-400"><CarFront size={25} /></div>
            <h3 className="mt-4 font-semibold text-[#101B35]">{recherche || filtreStatut ? "Aucun véhicule correspondant" : "Aucun véhicule enregistré"}</h3>
            <p className="mt-2 text-sm text-slate-500">Enregistre le premier véhicule de ton auto-école.</p>
            {!recherche && !filtreStatut && (
              <Link href="/gerant/vehicules/nouveau" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700">
                <Plus size={17} /> Enregistrer un véhicule
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left">
              <thead className="bg-slate-50">
                <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-4">Immatriculation</th>
                  <th className="px-4 py-4">Marque</th>
                  <th className="px-4 py-4">Modèle</th>
                  <th className="px-4 py-4">Année</th>
                  <th className="px-4 py-4">État</th>
                  <th className="px-5 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((vehicule) => {
                  const status = VEHICULE_STATUSES[vehicule.statut];
                  return (
                    <tr key={vehicule.id} className="transition hover:bg-slate-50/70">
                      <td className="px-5 py-4 text-sm font-bold text-[#101B35]">{vehicule.immatriculation}</td>
                      <td className="px-4 py-4 text-sm text-slate-600">{vehicule.marque}</td>
                      <td className="px-4 py-4 text-sm text-slate-600">{vehicule.modele}</td>
                      <td className="px-4 py-4 text-sm text-slate-600">{vehicule.annee}</td>
                      <td className="px-4 py-4"><StatusBadge tone={status?.tone}>{status?.label || vehicule.statut}</StatusBadge></td>
                      <td className="px-5 py-4 text-right">
                        <Link href={`/gerant/vehicules/${vehicule.id}`} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#1D4ED8] transition hover:bg-blue-50">
                          <Eye size={15} /> Consulter
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
