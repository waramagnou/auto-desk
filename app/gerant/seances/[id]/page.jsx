import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, CarFront, UserRound, Pencil, CheckCircle2 } from "lucide-react";
import { requireGerantSeances } from "@/features/seances/server";
import { mettreAJourSuiviSeance } from "@/features/seances/actions/update";
import { SEANCE_ERRORS, SEANCE_STATUSES } from "@/features/seances/constants";
import { isUuid } from "@/lib/utils/validation";
import { formatNumber } from "@/lib/utils/formatters";
import StatusBadge from "@/components/ui/StatusBadge";
import CancelSeanceForm from "@/features/seances/components/CancelSeanceForm";

function dateLocale(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Lome", dateStyle: "full" }).format(new Date(value));
}

function heureLocale(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Lome", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

function Information({ icon: Icon, label, value }) {
  return <div className="flex gap-3 py-3"><div className="mt-0.5 text-slate-400"><Icon size={18} /></div><div><p className="text-xs text-slate-400">{label}</p><p className="mt-1 text-sm font-medium text-[#101B35]">{value || "—"}</p></div></div>;
}

export default async function SeanceDetailPage({ params, searchParams }) {
  const { admin } = await requireGerantSeances();
  const { id } = await params;
  const query = await searchParams;
  if (!isUuid(id)) notFound();

  const { data: seance, error } = await admin
    .from("seances_conduite")
    .select("id, candidat_id, moniteur_id, vehicule_id, date_heure_debut, duree_prevue_minutes, duree_reelle_minutes, statut, observations")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Détail de séance :", error);
    throw new Error("Impossible de charger la séance.");
  }
  if (!seance) notFound();

  const [candidatResult, moniteurResult, vehiculeResult] = await Promise.all([
    admin.from("candidats").select("id, personne_id, numero_dossier").eq("id", seance.candidat_id).maybeSingle(),
    admin.from("moniteurs").select("id, personne_id, numero_matricule").eq("id", seance.moniteur_id).maybeSingle(),
    admin.from("vehicules").select("id, immatriculation, marque, modele").eq("id", seance.vehicule_id).maybeSingle(),
  ]);

  for (const result of [candidatResult, moniteurResult, vehiculeResult]) {
    if (result.error) {
      console.error("Ressource liée à la séance :", result.error);
      throw new Error("Impossible de charger les ressources de cette séance.");
    }
  }

  const personneIds = [candidatResult.data?.personne_id, moniteurResult.data?.personne_id].filter(Boolean);
  const personnesResult = personneIds.length
    ? await admin.from("personnes").select("id, nom, prenom").in("id", personneIds)
    : { data: [], error: null };
  if (personnesResult.error) {
    console.error("Personnes de la séance :", personnesResult.error);
    throw new Error("Impossible de charger les personnes associées à la séance.");
  }

  const personnes = new Map((personnesResult.data || []).map((item) => [item.id, item]));
  const candidat = candidatResult.data;
  const moniteur = moniteurResult.data;
  const vehicule = vehiculeResult.data;
  const personneCandidat = personnes.get(candidat?.personne_id) || {};
  const personneMoniteur = personnes.get(moniteur?.personne_id) || {};
  const status = SEANCE_STATUSES[seance.statut] || { label: seance.statut, tone: "slate" };
  const messageErreur = typeof query?.erreur === "string" ? SEANCE_ERRORS[query.erreur] : null;
  const dureeAffichee = seance.duree_reelle_minutes || seance.duree_prevue_minutes;
  const finPrevue = new Date(new Date(seance.date_heure_debut).getTime() + Number(seance.duree_prevue_minutes) * 60000).toISOString();
  const estCloturee = ["terminee", "annulee", "absence"].includes(seance.statut);

  return (
    <div className="space-y-7">
      <section>
        <Link href="/gerant/seances" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#1D4ED8]"><ArrowLeft size={17} />Retour au planning</Link>
        <div className="mt-6 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#0F766E]">Suivi pédagogique</p>
            <h1 className="mt-2 text-2xl font-bold text-[#101B35] sm:text-3xl">Détail de la séance</h1>
            <p className="mt-2 text-sm text-slate-500">{dateLocale(seance.date_heure_debut)} · {heureLocale(seance.date_heure_debut)} – {heureLocale(finPrevue)}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            {!estCloturee && seance.statut === "planifiee" && <Link href={`/gerant/seances/${id}/modifier`} className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"><Pencil size={17} />Modifier</Link>}
            {!estCloturee && <CancelSeanceForm seanceId={id} />}
          </div>
        </div>
      </section>

      {query?.updated === "1" && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">Les informations de la séance ont été modifiées.</p>}
      {query?.tracked === "1" && <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800"><CheckCircle2 size={18} />Le suivi de la séance a été enregistré.</p>}
      {query?.cancelled === "1" && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-800">La séance a été annulée. Elle reste conservée dans l'historique.</p>}
      {messageErreur && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm leading-6 text-red-700">{messageErreur}</div>}

      <section className="grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Statut</p><div className="mt-3"><StatusBadge tone={status.tone}>{status.label}</StatusBadge></div></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Durée prévue</p><p className="mt-3 text-2xl font-bold text-[#101B35]">{formatNumber(seance.duree_prevue_minutes)} min</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Durée réelle</p><p className="mt-3 text-2xl font-bold text-[#0F766E]">{seance.duree_reelle_minutes ? `${formatNumber(seance.duree_reelle_minutes)} min` : "Non renseignée"}</p></article>
      </section>

      <section className="grid gap-5 lg:grid-cols-3">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-center gap-3 border-b border-slate-100 pb-4"><UserRound className="text-[#1D4ED8]" size={20} /><h2 className="font-bold text-[#101B35]">Candidat</h2></div><div className="mt-2"><Information icon={UserRound} label="Nom complet" value={`${personneCandidat.prenom || ""} ${personneCandidat.nom || ""}`.trim()} /><Information icon={CalendarDays} label="Dossier" value={candidat?.numero_dossier} /></div></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-center gap-3 border-b border-slate-100 pb-4"><UserRound className="text-[#0F766E]" size={20} /><h2 className="font-bold text-[#101B35]">Moniteur</h2></div><div className="mt-2"><Information icon={UserRound} label="Nom complet" value={`${personneMoniteur.prenom || ""} ${personneMoniteur.nom || ""}`.trim()} /><Information icon={CalendarDays} label="Matricule" value={moniteur?.numero_matricule} /></div></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-center gap-3 border-b border-slate-100 pb-4"><CarFront className="text-amber-600" size={20} /><h2 className="font-bold text-[#101B35]">Véhicule</h2></div><div className="mt-2"><Information icon={CarFront} label="Immatriculation" value={vehicule?.immatriculation} /><Information icon={CarFront} label="Modèle" value={`${vehicule?.marque || ""} ${vehicule?.modele || ""}`.trim()} /></div></article>
      </section>

      {seance.observations && <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-bold text-[#101B35]">Observations / compte rendu</h2><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">{seance.observations}</p></section>}

      {!estCloturee && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="font-bold text-[#101B35]">Suivi de la séance</h2>
          <p className="mt-1 text-sm text-slate-500">Après la conduite, enregistre le statut et la durée réellement effectuée.</p>
          <form action={mettreAJourSuiviSeance} className="mt-5 space-y-5">
            <input type="hidden" name="seanceId" value={id} />
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block"><span className="text-sm font-semibold text-[#101B35]">Statut de la séance</span><select name="statut" defaultValue={seance.statut} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#101B35] outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100"><option value="planifiee">Programmée</option><option value="en_cours">En cours</option><option value="terminee">Effectuée</option><option value="absence">Absence du candidat</option></select></label>
              <label className="block"><span className="text-sm font-semibold text-[#101B35]">Durée réellement effectuée (minutes)</span><input name="dureeReelleMinutes" type="number" min="1" max="1440" step="1" defaultValue={seance.duree_reelle_minutes || ""} placeholder="Ex. : 55" className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#101B35] outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100" /><span className="mt-2 block text-xs text-slate-400">Obligatoire lorsque le statut est « Effectuée ».</span></label>
            </div>
            <label className="block"><span className="text-sm font-semibold text-[#101B35]">Compte rendu / observations</span><textarea name="observations" rows={3} defaultValue={seance.observations || ""} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#101B35] outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100" placeholder="Déroulement de la séance, difficultés rencontrées, remarques..." /></label>
            <div className="flex justify-end"><button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"><CheckCircle2 size={17} />Enregistrer le suivi</button></div>
          </form>
        </section>
      )}

      {seance.statut === "terminee" && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm leading-6 text-emerald-800">Séance effectuée : {formatNumber(dureeAffichee)} minutes de conduite ont été enregistrées.</div>}
      {seance.statut === "absence" && <div className="rounded-xl border border-orange-200 bg-orange-50 px-5 py-4 text-sm leading-6 text-orange-800">Le candidat a été marqué absent pour cette séance.</div>}
    </div>
  );
}
