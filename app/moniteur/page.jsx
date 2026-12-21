import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  GraduationCap,
  Users,
} from "lucide-react";
import { requireRole } from "@/features/auth/server";
import { enrichirSeances } from "@/features/seances/queries";
import { chargerCandidatsAffectesMoniteur } from "@/features/moniteurs/queries";
import { SEANCE_STATUSES } from "@/features/seances/constants";
import { formatNumber } from "@/lib/utils/formatters";

export const metadata = { title: "Mon tableau de bord" };

function dateEtHeure(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Africa/Lome",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default async function MoniteurPage() {
  const { profile, admin } = await requireRole("moniteur");
  const [moniteurResult, personneResult] = await Promise.all([
    admin
      .from("moniteurs")
      .select("id, numero_matricule")
      .eq("personne_id", profile.personne_id)
      .maybeSingle(),
    admin
      .from("personnes")
      .select("nom, prenom")
      .eq("id", profile.personne_id)
      .maybeSingle(),
  ]);

  if (moniteurResult.error) {
    console.error("Dossier moniteur :", moniteurResult.error);
    throw new Error("Impossible de charger le dossier du moniteur.");
  }

  const moniteur = moniteurResult.data;
  let seances = [];
  if (moniteur) {
    const { data, error } = await admin
      .from("seances_conduite")
      .select(
        "id, candidat_id, moniteur_id, vehicule_id, date_heure_debut, duree_prevue_minutes, duree_reelle_minutes, statut, observations"
      )
      .eq("moniteur_id", moniteur.id)
      .order("date_heure_debut", { ascending: true })
      .limit(300);

    if (error) {
      console.error("Séances du moniteur :", error);
      throw new Error("Impossible de charger les séances attribuées.");
    }
    seances = await enrichirSeances(admin, data || []);
  }

  const maintenant = Date.now();
  const programmees = seances.filter((item) => item.statut === "planifiee");
  const aVenir = programmees
    .filter((item) => new Date(item.date_heure_debut).getTime() >= maintenant)
    .slice(0, 6);
  const terminees = seances.filter((item) => item.statut === "terminee");
  const heuresEnMinutes = terminees.reduce(
    (total, item) =>
      total + Number(item.duree_reelle_minutes || item.duree_prevue_minutes || 0),
    0
  );
  const heures = Math.floor(heuresEnMinutes / 60);
  const minutes = heuresEnMinutes % 60;

  const candidatsAffectes = moniteur
    ? await chargerCandidatsAffectesMoniteur(admin, moniteur.id)
    : [];
  const candidats = new Map(candidatsAffectes.map((item) => [item.id, item]));

  const personne = personneResult.data || {};
  const nom = `${personne.prenom || ""} ${personne.nom || ""}`.trim() || "Moniteur";
  const indicateurs = [
    {
      label: "Séances planifiées",
      valeur: formatNumber(programmees.length),
      detail: "Toutes les séances à venir",
      icon: CalendarDays,
      tone: "bg-blue-50 text-blue-700",
    },
    {
      label: "Candidats suivis",
      valeur: formatNumber(candidats.size),
      detail: "Candidats qui te sont affectés",
      icon: Users,
      tone: "bg-violet-50 text-violet-700",
    },
    {
      label: "Séances effectuées",
      valeur: formatNumber(terminees.length),
      detail: "Séances marquées terminées",
      icon: CheckCircle2,
      tone: "bg-emerald-50 text-emerald-700",
    },
    {
      label: "Heures enregistrées",
      valeur: `${heures} h ${minutes.toString().padStart(2, "0")}`,
      detail: "Durées réelles des séances",
      icon: Clock3,
      tone: "bg-amber-50 text-amber-700",
    },
  ];

  return (
    <div className="space-y-7">
      <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-700">Tableau de bord moniteur</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#101B35] sm:text-3xl">
            Bonjour {personne.prenom || nom}
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Retrouvez votre planning, vos candidats et le suivi de vos heures de conduite.
          </p>
          {moniteur?.numero_matricule && (
            <p className="mt-2 text-xs font-medium text-slate-400">
              Matricule : {moniteur.numero_matricule}
            </p>
          )}
        </div>
        <Link
          href="/moniteur/planning"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          Ouvrir mon planning <ArrowRight size={16} />
        </Link>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {indicateurs.map(({ label, valeur, detail, icon: Icon, tone }) => (
          <article key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-slate-600">{label}</p>
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                <Icon size={20} />
              </span>
            </div>
            <p className="mt-5 text-2xl font-bold tracking-tight text-[#101B35]">{valeur}</p>
            <p className="mt-1 text-xs text-slate-400">{detail}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <Link href="/moniteur/candidats" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
          <Users className="text-violet-700" size={20}/><p className="mt-3 text-sm font-bold text-[#101B35]">Mes candidats</p><p className="mt-1 text-xs text-slate-500">Consulter les dossiers et coordonnées.</p>
        </Link>
        <Link href="/moniteur/resultats" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
          <CheckCircle2 className="text-emerald-700" size={20}/><p className="mt-3 text-sm font-bold text-[#101B35]">Résultats des examens</p><p className="mt-1 text-xs text-slate-500">Suivre les scores des candidats attribués.</p>
        </Link>
        <Link href="/moniteur/pedagogie/questions" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
          <GraduationCap className="text-blue-700" size={20}/><p className="mt-3 text-sm font-bold text-[#101B35]">Banque de questions</p><p className="mt-1 text-xs text-slate-500">Consulter les questions publiées.</p>
        </Link>
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(300px,0.8fr)]">
        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
            <div>
              <h2 className="font-bold text-[#101B35]">Mes prochaines séances</h2>
              <p className="mt-1 text-xs text-slate-400">Les séances de conduite qui te sont attribuées.</p>
            </div>
            <Link href="/moniteur/planning" className="text-xs font-semibold text-blue-700 hover:text-blue-900">
              Tout voir <ArrowRight size={14} className="ml-1 inline" />
            </Link>
          </div>
          {aVenir.length === 0 ? (
            <p className="px-5 py-9 text-sm text-slate-500">Aucune séance programmée à venir.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {aVenir.map((seance) => {
                const statut = SEANCE_STATUSES[seance.statut] || { label: seance.statut };
                const nomCandidat = `${seance.candidat?.personne?.prenom || ""} ${seance.candidat?.personne?.nom || ""}`.trim();
                return (
                  <div key={seance.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div>
                      <p className="text-sm font-semibold text-[#101B35]">{dateEtHeure(seance.date_heure_debut)}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {nomCandidat || "Candidat"} · {seance.vehicule?.immatriculation || "Véhicule non renseigné"}
                      </p>
                    </div>
                    <span className="w-fit rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-semibold text-blue-700">
                      {statut.label || "Planifiée"} · {seance.duree_prevue_minutes} min
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
              <GraduationCap size={20} />
            </span>
            <div>
              <h2 className="font-bold text-[#101B35]">Mes candidats</h2>
              <p className="mt-1 text-xs text-slate-400">Candidats attribués par les séances de conduite et les cours théoriques.</p>
            </div>
          </div>
          {candidats.size === 0 ? (
            <p className="mt-5 text-sm leading-6 text-slate-500">Les candidats attribués par les séances de conduite et les cours théoriques apparaîtront ici.</p>
          ) : (
            <div className="mt-5 space-y-3">
              {[...candidats.values()].slice(0, 7).map((candidat) => {
                const candidatNom = `${candidat.personne?.prenom || ""} ${candidat.personne?.nom || ""}`.trim();
                return (
                  <div key={candidat.id} className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
                      {(candidatNom || "C").slice(0, 1).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#101B35]">{candidatNom || "Candidat"}</p>
                      <p className="text-xs text-slate-400">Dossier {candidat.numero_dossier || "—"} · Permis {candidat.categorie_permis || "—"}</p>
                      {candidat.personne?.telephone && <p className="mt-0.5 text-[11px] text-slate-400">{candidat.personne.telephone}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <Link href="/moniteur/candidats" className="mt-5 inline-flex items-center gap-2 text-xs font-semibold text-blue-700 hover:text-blue-900">
            Consulter tous mes candidats <ArrowRight size={14} />
          </Link>
        </article>
      </section>

      <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <Clock3 size={20} />
          </span>
          <div>
            <h2 className="font-bold text-[#101B35]">Total des heures de conduite</h2>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Calculé à partir des durées réelles ou prévues des séances terminées.
            </p>
          </div>
        </div>
        <p className="text-2xl font-extrabold text-[#101B35]">
          {heures} h {minutes.toString().padStart(2, "0")}
        </p>
      </section>
    </div>
  );
}
