import Link from "next/link";
import { ArrowLeft, CalendarDays, CarFront, CheckCircle2, MapPin, UserRound, Users } from "lucide-react";
import { requireRole } from "@/features/auth/server";
import { enrichirSeances, enrichirCoursTheoriques } from "@/features/seances/queries";
import { SEANCE_STATUSES } from "@/features/seances/constants";
import { confirmerSeanceMoniteur } from "@/features/seances/actions/moniteur";
import { mettreAJourCoursTheoriqueMoniteur } from "@/features/seances/actions/cours-theoriques";
import StatusBadge from "@/components/ui/StatusBadge";

export const metadata = { title: "Mon planning" };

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

export default async function MoniteurPlanningPage({ searchParams }) {
  const { profile, admin } = await requireRole("moniteur");
  const params = await searchParams;
  const { data: moniteur, error: moniteurError } = await admin
    .from("moniteurs")
    .select("id")
    .eq("personne_id", profile.personne_id)
    .maybeSingle();

  if (moniteurError) {
    console.error(moniteurError);
    throw new Error("Impossible de retrouver le dossier du moniteur.");
  }

  let seances = [];
  let cours = [];
  if (moniteur) {
    const [seancesResult, coursResult] = await Promise.all([
      admin.from("seances_conduite")
        .select("id, candidat_id, moniteur_id, vehicule_id, date_heure_debut, duree_prevue_minutes, duree_reelle_minutes, statut, observations")
        .eq("moniteur_id", moniteur.id)
        .order("date_heure_debut", { ascending: true })
        .limit(500),
      admin.from("cours_theoriques")
        .select("id, titre, description, lieu, moniteur_id, date_heure_debut, duree_prevue_minutes, statut, observations")
        .eq("moniteur_id", moniteur.id)
        .order("date_heure_debut", { ascending: true })
        .limit(500),
    ]);

    if (seancesResult.error || coursResult.error) {
      console.error("Planning du moniteur :", seancesResult.error || coursResult.error);
      throw new Error("Impossible de charger toutes les activités du planning. Vérifie la migration Phase 8.");
    }
    [seances, cours] = await Promise.all([
      enrichirSeances(admin, seancesResult.data || []),
      enrichirCoursTheoriques(admin, coursResult.data || []),
    ]);
  }

  const maintenant = Date.now();
  const seancesAVenir = seances.filter((item) => !["terminee", "annulee", "absence"].includes(item.statut) && new Date(item.date_heure_debut).getTime() >= maintenant);
  const seancesHistorique = seances.filter((item) => !seancesAVenir.some((aVenir) => aVenir.id === item.id));
  const coursAVenir = cours.filter((item) => !["terminee", "annulee"].includes(item.statut) && new Date(item.date_heure_debut).getTime() >= maintenant);
  const coursHistorique = cours.filter((item) => !coursAVenir.some((aVenir) => aVenir.id === item.id));

  return (
    <div className="space-y-7">
      <header>
        <Link href="/moniteur" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#1D4ED8]"><ArrowLeft size={17} />Retour au tableau de bord</Link>
        <p className="mt-6 text-xs font-bold uppercase tracking-[0.15em] text-teal-700">Organisation</p>
        <h1 className="mt-2 text-2xl font-bold text-[#101B35] sm:text-3xl">Mon planning</h1>
        <p className="mt-2 text-sm text-slate-500">Retrouve au même endroit les cours théoriques et les séances de conduite qui te sont attribués.</p>
      </header>

      {params?.seanceMisAJour === "1" && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">Le suivi de la séance de conduite a été enregistré.</p>}
      {params?.coursMisAJour === "1" && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">Le statut du cours théorique a été mis à jour.</p>}
      {params?.erreur === "trop_tot" && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-800">Tu pourras confirmer l'activité à partir de son heure de début prévue.</p>}
      {params?.erreur && params.erreur !== "trop_tot" && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-800">L'activité n'a pas pu être mise à jour. Vérifie le statut et la durée réelle indiqués.</p>}

      <section className="grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm font-semibold text-slate-500">Séances de conduite</p><p className="mt-3 text-3xl font-bold text-[#101B35]">{seances.length}</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm font-semibold text-slate-500">Cours théoriques</p><p className="mt-3 text-3xl font-bold text-[#101B35]">{cours.length}</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm font-semibold text-slate-500">Activités à venir</p><p className="mt-3 text-3xl font-bold text-blue-700">{seancesAVenir.length + coursAVenir.length}</p></article>
      </section>

      <section className="space-y-4">
        <SectionTitre titre="À venir" description="Les prochaines séances et les prochains cours à assurer." />
        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-bold text-[#101B35]">Séances de conduite</h2><p className="mt-1 text-xs text-slate-400">{seancesAVenir.length} séance(s)</p></div>
          <div className="divide-y divide-slate-100">
            {!seancesAVenir.length ? <p className="px-5 py-8 text-sm text-slate-500">Aucune séance de conduite à venir.</p> : seancesAVenir.map((seance) => <article key={seance.id} className="grid gap-4 px-5 py-5 xl:grid-cols-[minmax(0,1fr)_minmax(280px,0.8fr)] xl:items-center">
              <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-[#101B35]">{dateEtHeure(seance.date_heure_debut)}</h3><StatusBadge tone={(SEANCE_STATUSES[seance.statut] || {}).tone || "slate"}>{(SEANCE_STATUSES[seance.statut] || {}).label || seance.statut}</StatusBadge></div><p className="mt-2 flex items-center gap-2 text-sm text-slate-600"><UserRound size={15}/>{`${seance.candidat?.personne?.prenom || ""} ${seance.candidat?.personne?.nom || ""}`.trim() || "Candidat"} · {seance.candidat?.numero_dossier || "—"}</p><p className="mt-1 flex items-center gap-2 text-xs text-slate-500"><CarFront size={14}/>{seance.vehicule?.immatriculation || "Véhicule non renseigné"} · {seance.duree_prevue_minutes} min prévues</p></div>
              {new Date(seance.date_heure_debut).getTime() <= maintenant ? <form action={confirmerSeanceMoniteur} className="grid gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-2"><input type="hidden" name="seanceId" value={seance.id}/><label><span className="text-xs font-semibold text-slate-600">Confirmer le statut</span><select name="statut" defaultValue="terminee" className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><option value="en_cours">En cours</option><option value="terminee">Effectuée</option><option value="absence">Candidat absent</option><option value="annulee">Annulée</option></select></label><label><span className="text-xs font-semibold text-slate-600">Durée réelle (min)</span><input name="dureeReelleMinutes" type="number" min="1" max="1440" placeholder="Ex. 55" className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"/></label><label className="sm:col-span-2"><span className="text-xs font-semibold text-slate-600">Compte rendu (facultatif)</span><input name="observations" defaultValue={seance.observations || ""} placeholder="Observations sur la séance" className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"/></label><button className="rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-xs font-semibold text-white sm:col-span-2"><CheckCircle2 size={14} className="mr-1 inline"/>Enregistrer le suivi</button><p className="text-[11px] text-slate-400 sm:col-span-2">La durée réelle est obligatoire lorsque tu choisis « Effectuée ».</p></form> : <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Le suivi sera disponible à partir de l'heure prévue de la séance.</p>}
            </article>)}
          </div>
        </article>

        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-bold text-[#101B35]">Cours théoriques</h2><p className="mt-1 text-xs text-slate-400">{coursAVenir.length} cours</p></div>
          <div className="divide-y divide-slate-100">
            {!coursAVenir.length ? <p className="px-5 py-8 text-sm text-slate-500">Aucun cours théorique à venir.</p> : coursAVenir.map((item) => <article key={item.id} className="grid gap-4 px-5 py-5 xl:grid-cols-[minmax(0,1fr)_minmax(280px,0.8fr)] xl:items-center">
              <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-[#101B35]">{item.titre}</h3><StatusBadge tone={(COURS_STATUSES[item.statut] || {}).tone || "slate"}>{(COURS_STATUSES[item.statut] || {}).label || item.statut}</StatusBadge></div><p className="mt-2 flex items-center gap-2 text-sm text-slate-600"><CalendarDays size={15}/>{dateEtHeure(item.date_heure_debut)} · {item.duree_prevue_minutes} min</p><p className="mt-1 flex items-center gap-2 text-xs text-slate-500"><Users size={14}/>{item.participants.length} candidat(s) inscrit(s)</p>{item.lieu && <p className="mt-1 flex items-center gap-2 text-xs text-slate-500"><MapPin size={14}/>{item.lieu}</p>}{item.description && <p className="mt-2 text-sm text-slate-500">{item.description}</p>}</div>
              {new Date(item.date_heure_debut).getTime() <= maintenant ? <form action={mettreAJourCoursTheoriqueMoniteur} className="grid gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-2"><input type="hidden" name="coursId" value={item.id}/><label><span className="text-xs font-semibold text-slate-600">Statut du cours</span><select name="statut" defaultValue="terminee" className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><option value="en_cours">En cours</option><option value="terminee">Effectué</option><option value="annulee">Annulé</option></select></label><label className="sm:col-span-2"><span className="text-xs font-semibold text-slate-600">Compte rendu (facultatif)</span><input name="observations" defaultValue={item.observations || ""} placeholder="Observations sur le cours" className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"/></label><button className="rounded-lg bg-[#101B35] px-4 py-2.5 text-xs font-semibold text-white sm:col-span-2">Mettre à jour le cours</button></form> : <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Le suivi sera disponible à partir de l'heure prévue du cours.</p>}
            </article>)}
          </div>
        </article>
      </section>

      <section className="space-y-4">
        <SectionTitre titre="Déjà effectuées / historique" description="Les activités passées, terminées, annulées ou signalées en absence." />
        <div className="grid gap-5 xl:grid-cols-2">
          <HistoryList title="Conduite" items={seancesHistorique} renderItem={(item) => <><p className="font-semibold text-[#101B35]">{dateEtHeure(item.date_heure_debut)}</p><p className="mt-1 text-xs text-slate-500">{`${item.candidat?.personne?.prenom || ""} ${item.candidat?.personne?.nom || ""}`.trim() || "Candidat"} · {item.vehicule?.immatriculation || "Véhicule"}</p><p className="mt-1 text-xs text-slate-400">{item.duree_reelle_minutes || item.duree_prevue_minutes} min {item.duree_reelle_minutes ? "réelles" : "prévues"}</p></>} renderAction={(item) => !["terminee", "annulee", "absence"].includes(item.statut) ? <form action={confirmerSeanceMoniteur} className="mt-3 grid gap-2 rounded-lg bg-slate-50 p-3"><input type="hidden" name="seanceId" value={item.id}/><label><span className="text-xs font-semibold text-slate-600">Clôturer / mettre à jour</span><select name="statut" defaultValue="terminee" className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><option value="en_cours">En cours</option><option value="terminee">Effectuée</option><option value="absence">Candidat absent</option><option value="annulee">Annulée</option></select></label><label><span className="text-xs font-semibold text-slate-600">Durée réelle (min)</span><input name="dureeReelleMinutes" type="number" min="1" max="1440" className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"/></label><label><span className="text-xs font-semibold text-slate-600">Observations</span><input name="observations" defaultValue={item.observations || ""} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"/></label><button className="rounded-lg bg-[#1D4ED8] px-3 py-2 text-xs font-semibold text-white">Enregistrer le suivi</button></form> : null} />
          <HistoryList title="Cours théoriques" items={coursHistorique} renderItem={(item) => <><p className="font-semibold text-[#101B35]">{item.titre}</p><p className="mt-1 text-xs text-slate-500">{dateEtHeure(item.date_heure_debut)} · {item.participants.length} candidat(s)</p><p className="mt-1 text-xs text-slate-400">{item.duree_prevue_minutes} min {item.lieu ? `· ${item.lieu}` : ""}</p></>} renderAction={(item) => !["terminee", "annulee"].includes(item.statut) ? <form action={mettreAJourCoursTheoriqueMoniteur} className="mt-3 grid gap-2 rounded-lg bg-slate-50 p-3"><input type="hidden" name="coursId" value={item.id}/><label><span className="text-xs font-semibold text-slate-600">Clôturer / mettre à jour</span><select name="statut" defaultValue="terminee" className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><option value="en_cours">En cours</option><option value="terminee">Effectué</option><option value="annulee">Annulé</option></select></label><label><span className="text-xs font-semibold text-slate-600">Observations</span><input name="observations" defaultValue={item.observations || ""} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"/></label><button className="rounded-lg bg-[#101B35] px-3 py-2 text-xs font-semibold text-white">Mettre à jour</button></form> : null} />
        </div>
      </section>
    </div>
  );
}

function SectionTitre({ titre, description }) {
  return <div><h2 className="text-lg font-bold text-[#101B35]">{titre}</h2><p className="mt-1 text-sm text-slate-500">{description}</p></div>;
}

function HistoryList({ title, items, renderItem, renderAction }) {
  return <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="border-b border-slate-100 px-5 py-4"><h3 className="font-bold text-[#101B35]">{title}</h3><p className="mt-1 text-xs text-slate-400">{items.length} activité(s)</p></div>{!items.length ? <p className="px-5 py-7 text-sm text-slate-500">Aucun historique pour le moment.</p> : <div className="divide-y divide-slate-100">{items.map((item) => { const status = (title === "Conduite" ? SEANCE_STATUSES : COURS_STATUSES)[item.statut] || { label: item.statut, tone: "slate" }; return <div key={item.id} className="flex flex-col gap-3 px-5 py-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0">{renderItem(item)}</div><StatusBadge tone={status.tone}>{status.label}</StatusBadge></div>{renderAction?.(item)}</div>; })}</div>}</article>;
}
