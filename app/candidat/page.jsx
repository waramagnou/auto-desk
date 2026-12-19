import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  History,
  UserRound,
} from "lucide-react";
import { requireCandidatPedagogie } from "@/features/pedagogie/server";
import { entrerCodeExamen } from "@/features/pedagogie/actions/examens";
import { formatCurrency, formatNumber } from "@/lib/utils/formatters";

export const metadata = { title: "Mon espace candidat" };

function dateEtHeure(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Africa/Lome",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default async function CandidatDashboardPage({ searchParams }) {
  const { admin, candidat, profile } = await requireCandidatPedagogie();
  const params = await searchParams;
  const maintenant = new Date().toISOString();

  const [
    personneResult,
    paiementsResult,
    seancesResult,
    derniereTentativeResult,
    tentativesCompteResult,
  ] = await Promise.all([
    admin
      .from("personnes")
      .select("nom, prenom, email, telephone, adresse, date_naissance")
      .eq("id", profile.personne_id)
      .maybeSingle(),
    admin.from("paiements").select("montant").eq("candidat_id", candidat.id),
    admin
      .from("seances_conduite")
      .select("id, moniteur_id, vehicule_id, date_heure_debut, duree_prevue_minutes, statut")
      .eq("candidat_id", candidat.id)
      .eq("statut", "planifiee")
      .gte("date_heure_debut", maintenant)
      .order("date_heure_debut", { ascending: true })
      .limit(4),
    admin
      .from("tentatives_examens_blancs")
      .select("id, score_pourcentage, debut, statut, bonnes_reponses, nombre_questions")
      .eq("candidat_id", candidat.id)
      .neq("statut", "en_cours")
      .order("debut", { ascending: false })
      .limit(3),
    admin
      .from("tentatives_examens_blancs")
      .select("id", { count: "exact", head: true })
      .eq("candidat_id", candidat.id)
      .neq("statut", "en_cours"),
  ]);

  for (const result of [
    personneResult,
    paiementsResult,
    seancesResult,
    derniereTentativeResult,
    tentativesCompteResult,
  ]) {
    if (result.error) console.error("Données du tableau de bord candidat :", result.error);
  }

  const personne = personneResult.data || {};
  const paiements = paiementsResult.data || [];
  const totalVerse = paiements.reduce(
    (total, paiement) => total + Number(paiement.montant || 0),
    0
  );
  const coutTotal = Number(candidat.cout_total_formation || 0);
  const solde = Math.max(0, coutTotal - totalVerse);
  const progressionPaiement =
    coutTotal > 0 ? Math.min(100, Math.round((totalVerse / coutTotal) * 100)) : 0;
  const prochaineSeances = seancesResult.data || [];
  const dernieresTentatives = derniereTentativeResult.data || [];
  const derniereTentative = dernieresTentatives[0] || null;
  const nombreExamens = tentativesCompteResult.count ?? 0;

  const moniteurIds = [...new Set(
    prochaineSeances.map((item) => item.moniteur_id).filter(Boolean)
  )];
  const vehiculeIds = [...new Set(
    prochaineSeances.map((item) => item.vehicule_id).filter(Boolean)
  )];
  const [moniteursResult, vehiculesResult] = await Promise.all([
    moniteurIds.length
      ? admin
          .from("moniteurs")
          .select("id, personne_id, numero_matricule")
          .in("id", moniteurIds)
      : Promise.resolve({ data: [], error: null }),
    vehiculeIds.length
      ? admin.from("vehicules").select("id, immatriculation").in("id", vehiculeIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const moniteurPersonneIds = [...new Set(
    (moniteursResult.data || []).map((item) => item.personne_id).filter(Boolean)
  )];
  const moniteurPersonnesResult = moniteurPersonneIds.length
    ? await admin
        .from("personnes")
        .select("id, nom, prenom")
        .in("id", moniteurPersonneIds)
    : { data: [], error: null };
  const moniteurPersonnes = new Map(
    (moniteurPersonnesResult.data || []).map((item) => [item.id, item])
  );
  const moniteurs = new Map(
    (moniteursResult.data || []).map((item) => [
      item.id,
      { ...item, personne: moniteurPersonnes.get(item.personne_id) },
    ])
  );
  const vehicules = new Map(
    (vehiculesResult.data || []).map((item) => [item.id, item])
  );

  const nomComplet = `${personne.prenom || ""} ${personne.nom || ""}`.trim();
  const aujourdHui = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Africa/Lome",
    dateStyle: "full",
  }).format(new Date());

  const indicateurs = [
    {
      label: "Examens réalisés",
      valeur: formatNumber(nombreExamens),
      detail: "Épreuves terminées",
      icon: ClipboardCheck,
      tone: "bg-blue-50 text-blue-700",
    },
    {
      label: "Prochaines séances",
      valeur: formatNumber(prochaineSeances.length),
      detail: "Séances à venir",
      icon: CalendarDays,
      tone: "bg-teal-50 text-teal-700",
    },
    {
      label: "Dernier résultat",
      valeur:
        derniereTentative?.score_pourcentage == null
          ? "—"
          : `${Number(derniereTentative.score_pourcentage).toLocaleString("fr-FR")} %`,
      detail: "Score de la dernière épreuve",
      icon: BookOpenCheck,
      tone: "bg-violet-50 text-violet-700",
    },
    {
      label: "Solde restant",
      valeur: formatCurrency(solde),
      detail: "Reste à régler",
      icon: CreditCard,
      tone: "bg-amber-50 text-amber-700",
    },
  ];

  return (
    <div className="space-y-7">
      <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-700">Tableau de bord candidat</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#101B35] sm:text-3xl">
            Bonjour{personne.prenom ? ` ${personne.prenom}` : " et bienvenue"}
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Voici le résumé de ta formation et de tes prochaines activités.
          </p>
          <p className="mt-2 text-xs font-medium text-slate-400">
            Dossier : {candidat.numero_dossier || "—"}
          </p>
        </div>
        <p className="text-sm font-medium capitalize text-slate-500">{aujourdHui}</p>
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

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,0.85fr)]">
        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
            <div>
              <h2 className="font-bold text-[#101B35]">Mon planning de conduite</h2>
              <p className="mt-1 text-xs text-slate-400">Les prochaines séances qui te sont attribuées.</p>
            </div>
            <Link href="/candidat/planning" className="text-xs font-semibold text-blue-700 hover:text-blue-900">
              Voir tout <ArrowRight size={14} className="ml-1 inline" />
            </Link>
          </div>
          {prochaineSeances.length === 0 ? (
            <p className="px-5 py-8 text-sm text-slate-500">Aucune séance de conduite n'est programmée pour le moment.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {prochaineSeances.map((seance) => {
                const moniteur = moniteurs.get(seance.moniteur_id);
                const vehicule = vehicules.get(seance.vehicule_id);
                const nomMoniteur = `${moniteur?.personne?.prenom || ""} ${moniteur?.personne?.nom || ""}`.trim();
                return (
                  <div key={seance.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div>
                      <p className="text-sm font-semibold text-[#101B35]">{dateEtHeure(seance.date_heure_debut)}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {seance.duree_prevue_minutes} min · {nomMoniteur || "Moniteur à confirmer"} · {vehicule?.immatriculation || "Véhicule à confirmer"}
                      </p>
                    </div>
                    <span className="w-fit rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-semibold text-blue-700">Planifiée</span>
                  </div>
                );
              })}
            </div>
          )}
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <CreditCard size={20} />
            </span>
            <div>
              <h2 className="font-bold text-[#101B35]">Suivi de paiement</h2>
              <p className="mt-1 text-xs text-slate-400">Situation financière de ta formation.</p>
            </div>
          </div>
          <div className="mt-6 flex items-end justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500">Montant déjà versé</p>
              <p className="mt-1 text-xl font-bold text-[#101B35]">{formatCurrency(totalVerse)}</p>
            </div>
            <p className="text-sm font-bold text-emerald-700">{progressionPaiement} %</p>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: `${progressionPaiement}%` }} />
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">Coût total</p>
              <p className="mt-1 text-sm font-bold text-[#101B35]">{formatCurrency(coutTotal)}</p>
            </div>
            <div className="rounded-xl bg-amber-50 p-3">
              <p className="text-[11px] text-amber-800">Reste à payer</p>
              <p className="mt-1 text-sm font-bold text-amber-900">{formatCurrency(solde)}</p>
            </div>
          </div>
        </article>
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="font-bold text-[#101B35]">Accéder à un examen blanc</h2>
              <p className="mt-1 text-sm leading-5 text-slate-500">
                Saisis le code commun communiqué par ton auto-école.
              </p>
            </div>
            <Link href="/candidat/examens" className="text-xs font-semibold text-blue-700 hover:text-blue-900">
              Mes examens <ArrowRight size={14} className="ml-1 inline" />
            </Link>
          </div>
          {params?.erreur && (
            <p role="alert" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Le code n'a pas pu être utilisé. Vérifie sa validité ou contacte ton auto-école.
            </p>
          )}
          <form action={entrerCodeExamen} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="block flex-1">
              <span className="text-xs font-semibold text-slate-600">Code d'accès (8 caractères)</span>
              <input
                name="codeAcces"
                required
                minLength={8}
                maxLength={8}
                autoCapitalize="characters"
                placeholder="Ex. : A7K9M2QX"
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-mono text-lg font-bold uppercase tracking-[0.16em] outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </label>
            <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700">
              Commencer <ArrowRight size={16} />
            </button>
          </form>
          <p className="mt-3 text-xs text-slate-400">Chaque candidat inscrit à la session peut utiliser le code une seule fois. Le chronomètre démarre à l'ouverture de son examen.</p>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-[#101B35]">Mes informations</h2>
              <p className="mt-1 text-xs text-slate-400">Coordonnées de ton dossier.</p>
            </div>
            <UserRound className="text-blue-700" size={20} />
          </div>
          <dl className="mt-5 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-slate-400">Nom complet</dt><dd className="mt-1 font-semibold text-[#101B35]">{nomComplet || "—"}</dd></div>
            <div><dt className="text-xs text-slate-400">E-mail</dt><dd className="mt-1 break-all font-medium text-slate-700">{personne.email || "—"}</dd></div>
            <div><dt className="text-xs text-slate-400">Téléphone</dt><dd className="mt-1 font-medium text-slate-700">{personne.telephone || "—"}</dd></div>
            <div><dt className="text-xs text-slate-400">Adresse</dt><dd className="mt-1 font-medium text-slate-700">{personne.adresse || "—"}</dd></div>
          </dl>
          <Link href="/candidat/securite" className="mt-5 inline-flex items-center gap-2 text-xs font-semibold text-blue-700 hover:text-blue-900">
            Modifier mon mot de passe <ArrowRight size={14} />
          </Link>
        </article>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-bold text-[#101B35]">Mes derniers résultats</h2>
            <p className="mt-1 text-xs text-slate-400">Historique de tes examens blancs.</p>
          </div>
          <Link href="/candidat/examens/historique" className="text-xs font-semibold text-blue-700 hover:text-blue-900">
            Tout voir <ArrowRight size={14} className="ml-1 inline" />
          </Link>
        </div>
        {dernieresTentatives.length === 0 ? (
          <p className="px-5 py-7 text-sm text-slate-500">Tu n'as pas encore terminé d'examen blanc.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {dernieresTentatives.map((tentative) => (
              <div key={tentative.id} className="flex items-center justify-between gap-4 px-5 py-3.5 sm:px-6">
                <div>
                  <p className="text-sm font-semibold text-[#101B35]">{dateEtHeure(tentative.debut)}</p>
                  <p className="mt-1 text-xs text-slate-400">{tentative.bonnes_reponses ?? 0}/{tentative.nombre_questions} bonnes réponses</p>
                </div>
                <div className="flex items-center gap-2 text-right">
                  <span className="hidden rounded-full bg-emerald-50 p-1.5 text-emerald-700 sm:inline-flex"><CheckCircle2 size={14} /></span>
                  <strong className="text-base font-bold text-[#101B35]">{Number(tentative.score_pourcentage || 0).toLocaleString("fr-FR")} %</strong>
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="border-t border-slate-100 px-5 py-3 sm:px-6">
          <Link href="/candidat/examens/historique" className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700 hover:text-blue-900">
            <History size={14} /> Consulter ma progression
          </Link>
        </div>
      </section>
    </div>
  );
}
