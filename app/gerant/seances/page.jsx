import Link from "next/link";
import { CalendarDays, Clock3, CheckCircle2, Plus, Search, Eye } from "lucide-react";
import { requireGerantSeances } from "@/features/seances/server";
import { enrichirSeances } from "@/features/seances/queries";
import { SEANCE_STATUSES } from "@/features/seances/constants";
import { formatNumber } from "@/lib/utils/formatters";
import StatusBadge from "@/components/ui/StatusBadge";

function afficherDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Africa/Lome",
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function afficherHeure(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Africa/Lome",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function heureFin(seance) {
  const debut = new Date(seance.date_heure_debut).getTime();
  const duree = Number(seance.duree_prevue_minutes || 0);
  return new Date(debut + duree * 60000).toISOString();
}

export default async function SeancesPage({ searchParams }) {
  const { admin } = await requireGerantSeances();
  const params = await searchParams;
  const recherche = typeof params?.q === "string" ? params.q.trim().toLocaleLowerCase("fr") : "";
  const filtreStatut = typeof params?.statut === "string" ? params.statut : "";

  const { data, error } = await admin
    .from("seances_conduite")
    .select("id, candidat_id, moniteur_id, vehicule_id, date_heure_debut, duree_prevue_minutes, duree_reelle_minutes, statut, observations")
    .order("date_heure_debut", { ascending: true })
    .limit(500);

  if (error) {
    console.error("Chargement des séances :", error);
    throw new Error("Impossible de charger le planning des séances.");
  }

  const liste = await enrichirSeances(admin, data || []);
  const comptes = Object.fromEntries(Object.keys(SEANCE_STATUSES).map((status) => [
    status,
    liste.filter((item) => item.statut === status).length,
  ]));
  const filtreValide = Object.hasOwn(SEANCE_STATUSES, filtreStatut);
  const seances = liste.filter((seance) => {
    if (filtreValide && seance.statut !== filtreStatut) return false;
    if (!recherche) return true;
    const contenu = [
      seance.candidat?.numero_dossier,
      seance.candidat?.personne?.prenom,
      seance.candidat?.personne?.nom,
      seance.moniteur?.numero_matricule,
      seance.moniteur?.personne?.prenom,
      seance.moniteur?.personne?.nom,
      seance.vehicule?.immatriculation,
      seance.vehicule?.marque,
      seance.vehicule?.modele,
    ].filter(Boolean).join(" ").toLocaleLowerCase("fr");
    return contenu.includes(recherche);
  });

  const statistiques = [
    { label: "Séances au total", value: liste.length, icon: CalendarDays, tone: "blue" },
    { label: "Programmées", value: comptes.planifiee, icon: Clock3, tone: "amber" },
    { label: "Effectuées", value: comptes.terminee, icon: CheckCircle2, tone: "green" },
  ];

  return (
    <div className="space-y-7">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#0F766E]">Organisation pédagogique</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#101B35] sm:text-3xl">Séances de conduite</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Planifiez les séances, affectez les ressources et suivez les heures réellement effectuées.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/gerant/cours-theoriques" className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-[#101B35] transition hover:bg-slate-50">
            Cours théoriques
          </Link>
          <Link href="/gerant/seances/nouveau" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700">
            <Plus size={17} /> Programmer une séance
          </Link>
        </div>
      </section>

      {params?.created === "1" && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">La séance a été programmée.</p>}

      <section className="grid gap-4 sm:grid-cols-3">
        {statistiques.map(({ label, value, icon: Icon, tone }) => (
          <article key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-slate-500">{label}</p>
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone === "blue" ? "bg-blue-50 text-blue-700" : tone === "amber" ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}><Icon size={20} /></span>
            </div>
            <p className="mt-3 text-3xl font-bold text-[#101B35]">{formatNumber(value)}</p>
          </article>
        ))}
      </section>

      <form action="/gerant/seances" method="GET" className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input type="search" name="q" defaultValue={recherche} placeholder="Candidat, moniteur, dossier ou véhicule..." className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100" />
        </div>
        <select name="statut" defaultValue={filtreValide ? filtreStatut : ""} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 outline-none focus:border-[#1D4ED8]">
          <option value="">Tous les statuts</option>
          {Object.entries(SEANCE_STATUSES).map(([value, status]) => <option key={value} value={value}>{status.label}</option>)}
        </select>
        <button type="submit" className="rounded-xl bg-[#101B35] px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800">Filtrer</button>
      </form>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-5">
          <h2 className="font-bold text-[#101B35]">Planning des séances</h2>
          <p className="mt-1 text-xs text-slate-400">{seances.length.toLocaleString("fr-FR")} séance(s) affichée(s), sur {liste.length.toLocaleString("fr-FR")} enregistrée(s).</p>
        </div>
        {seances.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-50 text-slate-400"><CalendarDays size={25} /></div>
            <h3 className="mt-4 font-semibold text-[#101B35]">Aucune séance trouvée</h3>
            <p className="mt-2 text-sm text-slate-500">Programme une séance ou modifie les critères de recherche.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left">
              <thead className="bg-slate-50"><tr className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-4">Date</th><th className="px-4 py-4">Horaire</th><th className="px-4 py-4">Candidat</th><th className="px-4 py-4">Moniteur</th><th className="px-4 py-4">Véhicule</th><th className="px-4 py-4">Statut</th><th className="px-5 py-4 text-right">Action</th>
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {seances.map((seance) => {
                  const status = SEANCE_STATUSES[seance.statut] || { label: seance.statut, tone: "slate" };
                  return <tr key={seance.id} className="transition hover:bg-slate-50/70">
                    <td className="px-5 py-4 text-sm font-medium text-[#101B35]">{afficherDate(seance.date_heure_debut)}</td>
                    <td className="px-4 py-4 text-sm text-slate-600">{afficherHeure(seance.date_heure_debut)} – {afficherHeure(heureFin(seance))}<span className="block text-xs text-slate-400">{seance.duree_prevue_minutes} min prévues</span></td>
                    <td className="px-4 py-4"><p className="text-sm font-semibold text-[#101B35]">{`${seance.candidat?.personne?.prenom || ""} ${seance.candidat?.personne?.nom || ""}`.trim() || "Candidat"}</p><p className="text-xs text-slate-400">{seance.candidat?.numero_dossier || "—"}</p></td>
                    <td className="px-4 py-4"><p className="text-sm text-slate-700">{`${seance.moniteur?.personne?.prenom || ""} ${seance.moniteur?.personne?.nom || ""}`.trim() || "Moniteur"}</p><p className="text-xs text-slate-400">{seance.moniteur?.numero_matricule || "—"}</p></td>
                    <td className="px-4 py-4"><p className="text-sm text-slate-700">{seance.vehicule?.immatriculation || "—"}</p><p className="text-xs text-slate-400">{[seance.vehicule?.marque, seance.vehicule?.modele].filter(Boolean).join(" ")}</p></td>
                    <td className="px-4 py-4"><StatusBadge tone={status.tone}>{status.label}</StatusBadge></td>
                    <td className="px-5 py-4 text-right"><Link href={`/gerant/seances/${seance.id}`} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#1D4ED8] transition hover:bg-blue-50"><Eye size={15} />Consulter</Link></td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
