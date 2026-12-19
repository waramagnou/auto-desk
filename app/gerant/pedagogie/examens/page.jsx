import {
  ArrowUpRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  FileCheck2,
  KeyRound,
  Settings2,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  chargerLignesParQuestion,
  chargerToutesLesLignes,
  requireGerantPedagogie,
} from "@/features/pedagogie/server";
import { modifierConfigurationExamen } from "@/features/pedagogie/actions/configuration";
import {
  creerProgrammeExamen,
  desactiverProgrammeExamen,
} from "@/features/pedagogie/actions/programmes";
import { STATUTS_EXAMEN } from "@/features/pedagogie/constants";
import { formatNumber } from "@/lib/utils/formatters";
import PageHeading from "@/components/ui/PageHeading";
import CandidatMultiSelect from "@/features/pedagogie/components/CandidatMultiSelect";

export const metadata = { title: "Examens blancs" };

function dateEtHeure(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Africa/Lome",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

const inputClass =
  "mt-2 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-[#101B35] outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

export default async function ConfigurationExamensPage({ searchParams }) {
  const { admin } = await requireGerantPedagogie();
  const params = await searchParams;

  const [
    configResult,
    questions,
    candidatsResult,
    profilsResult,
    programmesResult,
    tentativesResult,
  ] = await Promise.all([
    admin
      .from("configuration_examens_blancs")
      .select("nombre_questions, duree_minutes, seuil_reussite, updated_at")
      .eq("id", 1)
      .maybeSingle(),
    chargerToutesLesLignes(() =>
      admin
        .from("questions")
        .select("id")
        .eq("actif", true)
        .order("id", { ascending: true })
    ),
    admin
      .from("candidats")
      .select("id, personne_id, numero_dossier, statut")
      .order("id", { ascending: true }),
    admin
      .from("profils")
      .select("personne_id")
      .eq("role", "candidat")
      .eq("actif", true),
    admin
      .from("examens_blancs_programmes")
      .select(
        "id, candidat_id, code_acces, titre, date_heure_debut, date_heure_fin, nombre_questions, duree_minutes, seuil_reussite, actif, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(20),
    admin
      .from("tentatives_examens_blancs")
      .select(
        "id, candidat_id, programme_id, debut, fin, statut, bonnes_reponses, nombre_questions, score_pourcentage"
      )
      .neq("statut", "en_cours")
      .order("debut", { ascending: false })
      .limit(8),
  ]);

  for (const result of [
    configResult,
    candidatsResult,
    profilsResult,
    programmesResult,
    tentativesResult,
  ]) {
    if (result.error) {
      console.error("Chargement des examens blancs :", result.error);
      throw new Error("Impossible de charger la gestion des examens blancs.");
    }
  }

  const programmes = programmesResult.data || [];
  const programmeIds = programmes.map((item) => item.id);
  const participantsResult = programmeIds.length
    ? await admin
        .from("examens_blancs_participants")
        .select("programme_id, candidat_id")
        .in("programme_id", programmeIds)
    : { data: [], error: null };

  if (participantsResult.error) {
    console.error("Chargement des participants aux examens :", participantsResult.error);
    throw new Error("Impossible de charger les participants aux examens blancs.");
  }

  const questionIds = questions.map((item) => item.id);
  const [options, correctes] = questionIds.length
    ? await Promise.all([
        chargerLignesParQuestion(
          admin,
          "options_reponse",
          "id, question_id",
          questionIds,
          [["question_id", true]]
        ),
        chargerLignesParQuestion(
          admin,
          "reponses_correctes_questions",
          "question_id, option_reponse_id",
          questionIds,
          [["question_id", true]]
        ),
      ])
    : [[], []];

  const optionsCount = new Map();
  const correctesCount = new Map();
  for (const item of options) {
    optionsCount.set(item.question_id, (optionsCount.get(item.question_id) || 0) + 1);
  }
  for (const item of correctes) {
    correctesCount.set(item.question_id, (correctesCount.get(item.question_id) || 0) + 1);
  }
  const questionsEligibles = questions.filter(
    (item) =>
      (optionsCount.get(item.id) || 0) >= 2 &&
      (correctesCount.get(item.id) || 0) >= 1
  ).length;

  const candidats = candidatsResult.data || [];
  const profilsActifs = new Set(
    (profilsResult.data || []).map((item) => item.personne_id)
  );
  const candidatsEnFormation = candidats.filter(
    (item) => item.statut === "actif" && profilsActifs.has(item.personne_id)
  );
  const tousCandidatIds = [...new Set([
    ...candidats.map((item) => item.personne_id),
  ])];
  const { data: personnes, error: personnesError } = tousCandidatIds.length
    ? await admin
        .from("personnes")
        .select("id, nom, prenom")
        .in("id", tousCandidatIds)
    : { data: [], error: null };

  if (personnesError) {
    console.error("Chargement des noms des candidats :", personnesError);
    throw new Error("Impossible de charger les noms des candidats.");
  }

  const personnesMap = new Map((personnes || []).map((item) => [item.id, item]));
  const candidatsMap = new Map(candidats.map((item) => [item.id, item]));
  const nomCandidat = (candidatId) => {
    const candidat = candidatsMap.get(candidatId);
    const personne = candidat ? personnesMap.get(candidat.personne_id) : null;
    return personne
      ? `${personne.prenom || ""} ${personne.nom || ""}`.trim()
      : "Candidat";
  };

  const participantsParProgramme = new Map();
  for (const participant of participantsResult.data || []) {
    const liste = participantsParProgramme.get(participant.programme_id) || [];
    liste.push(participant.candidat_id);
    participantsParProgramme.set(participant.programme_id, liste);
  }

  // Les anciens programmes individuels sont également représentés dans la liste.
  for (const programme of programmes) {
    if (
      programme.candidat_id &&
      !(participantsParProgramme.get(programme.id) || []).includes(programme.candidat_id)
    ) {
      participantsParProgramme.set(programme.id, [
        ...(participantsParProgramme.get(programme.id) || []),
        programme.candidat_id,
      ]);
    }
  }

  const config = configResult.data || {
    nombre_questions: 20,
    duree_minutes: 30,
    seuil_reussite: 80,
  };
  const tentatives = tentativesResult.data || [];

  return (
    <div className="space-y-7">
      <PageHeading
        eyebrow="Préparation au code de la route"
        title="Examens blancs"
        description="Planifie une même épreuve pour plusieurs candidats. Un code commun est généré, tandis que chaque candidat dispose de sa propre tentative et de son propre résultat."
      />

      {params?.enregistre === "1" && (
        <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 size={17} /> Les paramètres ont été mis à jour.
        </p>
      )}
      {params?.programme === "cree" && (
        <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
            <CheckCircle2 size={18} /> Examen collectif planifié avec succès
          </div>
          <p className="mt-2 text-sm text-emerald-800">
            Le même code a été attribué aux {params?.participants || "plusieurs"} candidat(s) sélectionné(s) :
          </p>
          <p className="mt-3 inline-flex rounded-xl border border-emerald-200 bg-white px-5 py-3 font-mono text-2xl font-extrabold tracking-[0.2em] text-[#101B35]">
            {params?.code || "Voir la liste ci-dessous"}
          </p>
          <p className="mt-2 text-xs text-emerald-800">
            Chaque participant pourra utiliser ce code une seule fois pendant la période autorisée.
          </p>
        </div>
      )}
      {params?.desactive === "1" && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Le code sélectionné a été désactivé.
        </p>
      )}
      {params?.erreur && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {params.erreur === "programme"
            ? "Sélectionne au moins un candidat et vérifie le titre ainsi que la période de validité."
            : params.erreur === "candidats"
              ? "Un ou plusieurs candidats ne sont plus actifs ou ne possèdent pas de compte candidat actif. Actualise la page et recommence."
              : params.erreur === "configuration"
                ? "Configure les paramètres de l'examen avant de planifier."
                : params.erreur === "banque"
                  ? "La banque ne contient pas assez de questions publiées et complètes pour cette configuration."
                  : params.erreur === "participants"
                    ? "Le programme a été créé, mais la liste des participants n'a pas pu être enregistrée. Réessaie."
                    : params.erreur === "questions"
                      ? "Le sujet commun n'a pas pu être enregistré. Vérifie la migration Phase 7 puis réessaie."
                      : "L'opération n'a pas pu aboutir. Vérifie les informations puis réessaie."}
        </p>
      )}

      <section className="grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-500">Questions éligibles</span>
            <FileCheck2 className="text-blue-700" size={20} />
          </div>
          <p className="mt-4 text-3xl font-bold text-[#101B35]">{formatNumber(questionsEligibles)}</p>
          <p className="mt-1 text-xs text-slate-400">Questions publiées et complètes.</p>
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-500">Codes actifs</span>
            <KeyRound className="text-teal-700" size={20} />
          </div>
          <p className="mt-4 text-3xl font-bold text-[#101B35]">{programmes.filter((item) => item.actif).length}</p>
          <p className="mt-1 text-xs text-slate-400">Sessions non désactivées.</p>
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-500">Examens terminés</span>
            <BarChart3 className="text-violet-700" size={20} />
          </div>
          <p className="mt-4 text-3xl font-bold text-[#101B35]">{formatNumber(tentatives.length)}</p>
          <p className="mt-1 text-xs text-slate-400">Derniers résultats individuels.</p>
        </article>
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-start gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <CalendarClock size={20} />
            </div>
            <div>
              <h2 className="font-bold text-[#101B35]">Planifier un examen collectif</h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Sélectionne les candidats qui suivent actuellement leur formation. Un seul code sera partagé entre eux.
              </p>
            </div>
          </div>

          {questionsEligibles < config.nombre_questions && (
            <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              La banque comporte {questionsEligibles} question(s) éligible(s), alors que la configuration en demande {config.nombre_questions}.
            </p>
          )}

          <form action={creerProgrammeExamen} className="grid gap-4 sm:grid-cols-2">
            <CandidatMultiSelect
              candidats={candidatsEnFormation.map((item) => ({
                id: item.id,
                nomComplet: nomCandidat(item.id),
                numeroDossier: item.numero_dossier,
              }))}
            />

            <label className="block sm:col-span-2">
              <span className="text-sm font-semibold text-[#101B35]">Intitulé (facultatif)</span>
              <input
                name="titre"
                maxLength={160}
                defaultValue="Examen blanc du code de la route"
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="text-sm font-semibold text-[#101B35]">Ouverture du code</span>
              <input name="dateHeureDebut" type="datetime-local" required className={inputClass} />
            </label>
            <label className="block">
              <span className="text-sm font-semibold text-[#101B35]">Expiration du code</span>
              <input name="dateHeureFin" type="datetime-local" required className={inputClass} />
            </label>

            <div className="rounded-xl bg-slate-50 p-4 sm:col-span-2">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Paramètres appliqués à cette épreuve</p>
              <div className="mt-3 grid grid-cols-3 gap-3">
                <div><p className="text-xl font-bold text-[#101B35]">{config.nombre_questions}</p><p className="text-[11px] text-slate-500">Questions</p></div>
                <div><p className="text-xl font-bold text-[#101B35]">{config.duree_minutes} min</p><p className="text-[11px] text-slate-500">Durée</p></div>
                <div><p className="text-xl font-bold text-[#101B35]">{Number(config.seuil_reussite).toLocaleString("fr-FR")} %</p><p className="text-[11px] text-slate-500">Seuil</p></div>
              </div>
              <p className="mt-3 text-xs leading-5 text-slate-500">
                Les paramètres sont figés à la création. Chaque candidat aura son propre chronomètre et son propre résultat.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-400">Le code commun sera affiché après l'enregistrement.</p>
              <button
                type="submit"
                disabled={!candidatsEnFormation.length || questionsEligibles < config.nombre_questions}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Générer le code et planifier <ArrowUpRight size={16} />
              </button>
            </div>
          </form>
        </article>

        <article className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
              <Settings2 size={20} />
            </div>
            <div>
              <h2 className="font-bold text-[#101B35]">Paramètres généraux</h2>
              <p className="mt-1 text-xs text-slate-500">Valeurs par défaut pour les prochains examens.</p>
            </div>
          </div>
          <form action={modifierConfigurationExamen} className="space-y-4">
            <label className="block">
              <span className="text-sm font-semibold text-[#101B35]">Nombre de questions</span>
              <input type="number" name="nombreQuestions" min="1" max="500" required defaultValue={config.nombre_questions} className={inputClass} />
            </label>
            <label className="block">
              <span className="text-sm font-semibold text-[#101B35]">Durée (minutes)</span>
              <input type="number" name="dureeMinutes" min="1" max="300" required defaultValue={config.duree_minutes} className={inputClass} />
            </label>
            <label className="block">
              <span className="text-sm font-semibold text-[#101B35]">Seuil de réussite (%)</span>
              <input type="number" name="seuilReussite" min="0" max="100" step="0.01" required defaultValue={config.seuil_reussite} className={inputClass} />
            </label>
            <button type="submit" className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-[#101B35] transition hover:bg-slate-50">
              Enregistrer les paramètres
            </button>
          </form>
          <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-xs leading-5 text-blue-900">
            <ShieldCheck size={16} className="mb-1" /> Les bonnes réponses ne sont jamais transmises au navigateur du candidat. La correction est calculée côté serveur.
          </div>
        </article>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-5">
          <h2 className="font-bold text-[#101B35]">Examens programmés et codes communs</h2>
          <p className="mt-1 text-xs text-slate-400">Chaque code peut être utilisé une fois par chacun des candidats inscrits à la session.</p>
        </div>
        {programmes.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <KeyRound className="mx-auto text-slate-300" size={30} />
            <h3 className="mt-3 font-semibold text-[#101B35]">Aucun examen programmé</h3>
            <p className="mt-1 text-sm text-slate-500">Les codes générés apparaîtront ici.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {programmes.map((item) => {
              const participantIds = participantsParProgramme.get(item.id) || [];
              const nomsParticipants = participantIds.map(nomCandidat);
              return (
                <article key={item.id} className="flex flex-col gap-4 px-5 py-5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-[#101B35]">{item.titre}</h3>
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${item.actif ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                        {item.actif ? "Actif" : "Désactivé"}
                      </span>
                    </div>
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                      <Users size={14} /> {participantIds.length} participant(s)
                    </p>
                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      {nomsParticipants.length ? nomsParticipants.join(", ") : "Aucun participant renseigné"}
                    </p>
                    <p className="mt-2 text-xs text-slate-400">
                      Du {dateEtHeure(item.date_heure_debut)} au {dateEtHeure(item.date_heure_fin)} · {item.nombre_questions} questions · {item.duree_minutes} min
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-3">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Code à partager</p>
                      <p className="font-mono text-lg font-extrabold tracking-[0.18em] text-[#101B35]">{item.code_acces}</p>
                    </div>
                    {item.actif && (
                      <form action={desactiverProgrammeExamen}>
                        <input type="hidden" name="id" value={item.id} />
                        <button type="submit" className="rounded-lg border border-red-200 px-3 py-2.5 text-xs font-semibold text-red-700 transition hover:bg-red-50">
                          Désactiver
                        </button>
                      </form>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-5">
          <h2 className="font-bold text-[#101B35]">Derniers résultats enregistrés</h2>
          <p className="mt-1 text-xs text-slate-400">Un résultat distinct est enregistré pour chaque participant.</p>
        </div>
        {tentatives.length === 0 ? (
          <p className="px-5 py-8 text-sm text-slate-500">Aucun examen terminé pour le moment.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {tentatives.map((item) => {
              const statut = STATUTS_EXAMEN[item.statut] || {
                libelle: item.statut,
                style: "bg-slate-100 text-slate-600",
              };
              return (
                <div key={item.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-semibold text-[#101B35]">{nomCandidat(item.candidat_id)}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {dateEtHeure(item.debut)} · {item.bonnes_reponses ?? 0}/{item.nombre_questions} bonnes réponses
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${statut.style}`}>{statut.libelle}</span>
                    <strong className="text-lg font-extrabold text-[#101B35]">{Number(item.score_pourcentage || 0).toLocaleString("fr-FR")} %</strong>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
