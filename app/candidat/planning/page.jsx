import Link from "next/link";
import { ArrowLeft, BookOpen, CalendarDays, CarFront, MapPin, UserRound } from "lucide-react";
import { requireCandidatPedagogie } from "@/features/pedagogie/server";
import { enrichirSeances, enrichirCoursTheoriques } from "@/features/seances/queries";
import { SEANCE_STATUSES } from "@/features/seances/constants";
import StatusBadge from "@/components/ui/StatusBadge";

export const metadata = { title: "Mon planning de formation" };

const COURS_STATUSES = {
  planifiee: { label: "Programmé", tone: "blue" },
  en_cours: { label: "En cours", tone: "amber" },
  terminee: { label: "Effectué", tone: "green" },
  annulee: { label: "Annulé", tone: "red" },
};

function dateEtHeure(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Lome", dateStyle: "full", timeStyle: "short" }).format(new Date(value));
}

export default async function CandidatPlanningPage() {
  const { admin, candidat } = await requireCandidatPedagogie();
  const [seancesResult, participantsResult] = await Promise.all([
    admin.from("seances_conduite")
      .select("id, candidat_id, moniteur_id, vehicule_id, date_heure_debut, duree_prevue_minutes, duree_reelle_minutes, statut, observations")
      .eq("candidat_id", candidat.id)
      .order("date_heure_debut", { ascending: false })
      .limit(500),
    admin.from("cours_theoriques_participants")
      .select("cours_id")
      .eq("candidat_id", candidat.id),
  ]);

  if (seancesResult.error || participantsResult.error) {
    console.error("Planning candidat :", seancesResult.error || participantsResult.error);
    throw new Error("Impossible de charger le planning de formation. Vérifie la migration Phase 8.");
  }

  const seances = await enrichirSeances(admin, seancesResult.data || []);
  const coursIds = [...new Set((participantsResult.data || []).map((item) => item.cours_id))];
  let cours = [];
  if (coursIds.length) {
    const { data, error } = await admin.from("cours_theoriques")
      .select("id, titre, description, lieu, moniteur_id, date_heure_debut, duree_prevue_minutes, statut, observations")
      .in("id", coursIds)
      .order("date_heure_debut", { ascending: false });
    if (error) {
      console.error("Cours théoriques du candidat :", error);
      throw new Error("Impossible de charger les cours théoriques.");
    }
    cours = await enrichirCoursTheoriques(admin, data || []);
  }

  const maintenant = Date.now();
  const seancesAVenir = seances.filter((item) => !["terminee", "annulee", "absence"].includes(item.statut) && new Date(item.date_heure_debut).getTime() >= maintenant);
  const seancesHistorique = seances.filter((item) => !seancesAVenir.some((aVenir) => aVenir.id === item.id));
  const coursAVenir = cours.filter((item) => !["terminee", "annulee"].includes(item.statut) && new Date(item.date_heure_debut).getTime() >= maintenant);
  const coursHistorique = cours.filter((item) => !coursAVenir.some((aVenir) => aVenir.id === item.id));

  return (
    <div className="space-y-7">
      <section>
        <Link href="/candidat" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-blue-700"><ArrowLeft size={16}/>Retour à mon espace</Link>
        <div className="mt-6 flex items-start gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><CalendarDays size={21}/></span><div><p className="text-xs font-bold uppercase tracking-[0.15em] text-teal-700">Suivi de formation</p><h1 className="mt-1 text-2xl font-bold text-[#101B35] sm:text-3xl">Mon planning de formation</h1><p className="mt-2 text-sm text-slate-500">Retrouve tes séances de conduite et tes cours théoriques au même endroit.</p></div></div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3"><article className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm font-semibold text-slate-500">Séances de conduite</p><p className="mt-3 text-3xl font-bold text-[#101B35]">{seances.length}</p></article><article className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm font-semibold text-slate-500">Cours théoriques</p><p className="mt-3 text-3xl font-bold text-[#101B35]">{cours.length}</p></article><article className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm font-semibold text-slate-500">Activités à venir</p><p className="mt-3 text-3xl font-bold text-blue-700">{seancesAVenir.length + coursAVenir.length}</p></article></section>

      <section className="space-y-4">
        <SectionTitre titre="À venir" description="Les activités planifiées pour la suite de ta formation." />
        <div className="grid gap-5 xl:grid-cols-2">
          <ActivityList title="Séances de conduite" icon="conduite" items={seancesAVenir} empty="Aucune séance de conduite programmée pour le moment." renderItem={(item) => <><p className="font-semibold text-[#101B35]">{dateEtHeure(item.date_heure_debut)}</p><p className="mt-1 text-xs text-slate-500"><UserRound size={13} className="mr-1 inline"/>{`${item.moniteur?.personne?.prenom || ""} ${item.moniteur?.personne?.nom || ""}`.trim() || "Moniteur"}</p><p className="mt-1 text-xs text-slate-500"><CarFront size={13} className="mr-1 inline"/>{item.vehicule?.immatriculation || "Véhicule"} · {item.duree_prevue_minutes} min prévues</p></>} />
          <ActivityList title="Cours théoriques" icon="theorie" items={coursAVenir} empty="Aucun cours théorique programmé pour le moment." renderItem={(item) => <><p className="font-semibold text-[#101B35]">{item.titre}</p><p className="mt-1 text-xs text-slate-500">{dateEtHeure(item.date_heure_debut)} · {item.duree_prevue_minutes} min</p><p className="mt-1 text-xs text-slate-500"><UserRound size={13} className="mr-1 inline"/>{`${item.moniteur?.personne?.prenom || ""} ${item.moniteur?.personne?.nom || ""}`.trim() || "Moniteur"}</p>{item.lieu && <p className="mt-1 text-xs text-slate-500"><MapPin size={13} className="mr-1 inline"/>{item.lieu}</p>}</>} />
        </div>
      </section>

      <section className="space-y-4">
        <SectionTitre titre="Déjà effectuées / historique" description="Retrouve le statut et les informations essentielles de tes activités passées." />
        <div className="grid gap-5 xl:grid-cols-2">
          <ActivityList title="Historique de conduite" icon="conduite" items={seancesHistorique} empty="Aucune séance passée ou clôturée." renderItem={(item) => <><p className="font-semibold text-[#101B35]">{dateEtHeure(item.date_heure_debut)}</p><p className="mt-1 text-xs text-slate-500">{`${item.moniteur?.personne?.prenom || ""} ${item.moniteur?.personne?.nom || ""}`.trim() || "Moniteur"} · {item.vehicule?.immatriculation || "Véhicule"}</p><p className="mt-1 text-xs text-slate-400">{item.duree_reelle_minutes || item.duree_prevue_minutes} min {item.duree_reelle_minutes ? "réelles" : "prévues"}</p></>} />
          <ActivityList title="Historique des cours" icon="theorie" items={coursHistorique} empty="Aucun cours théorique passé ou clôturé." renderItem={(item) => <><p className="font-semibold text-[#101B35]">{item.titre}</p><p className="mt-1 text-xs text-slate-500">{dateEtHeure(item.date_heure_debut)} · {item.duree_prevue_minutes} min</p><p className="mt-1 text-xs text-slate-500">{`${item.moniteur?.personne?.prenom || ""} ${item.moniteur?.personne?.nom || ""}`.trim() || "Moniteur"}{item.lieu ? ` · ${item.lieu}` : ""}</p></>} />
        </div>
      </section>
    </div>
  );
}

function SectionTitre({ titre, description }) {
  return <div><h2 className="text-lg font-bold text-[#101B35]">{titre}</h2><p className="mt-1 text-sm text-slate-500">{description}</p></div>;
}

function ActivityList({ title, icon, items, empty, renderItem }) {
  const StatusMap = icon === "conduite" ? SEANCE_STATUSES : COURS_STATUSES;
  return <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">{icon === "conduite" ? <CarFront size={18}/> : <BookOpen size={18}/>}</span><h3 className="font-bold text-[#101B35]">{title}</h3></div>{!items.length ? <p className="px-5 py-8 text-sm text-slate-500">{empty}</p> : <div className="divide-y divide-slate-100">{items.map((item) => { const status = StatusMap[item.statut] || { label: item.statut, tone: "slate" }; return <div key={item.id} className="flex items-start justify-between gap-3 px-5 py-4"><div className="min-w-0">{renderItem(item)}</div><StatusBadge tone={status.tone}>{status.label}</StatusBadge></div>; })}</div>}</article>;
}
