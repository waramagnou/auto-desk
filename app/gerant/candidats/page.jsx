
import Link from "next/link";
import {
  Plus,
  Search,
  Users,
  Eye,
} from "lucide-react";

import { requireGerant } from "@/features/candidats/server";
import { formatDate as dateFr, formatCurrency as montantFCFA } from "@/lib/utils/formatters";

import { CANDIDAT_STATUS_PRESENTATION as statuts } from "@/features/candidats/constants";

export default async function CandidatsPage({ searchParams }) {
  const { admin } = await requireGerant();

  const params = await searchParams;

  const recherche =
    typeof params?.q === "string" ? params.q.trim() : "";

  const filtreStatut =
    typeof params?.statut === "string" ? params.statut : "";

  const filtreCompte =
    typeof params?.compte === "string" ? params.compte : "";

  // 1. Récupérer les dossiers
  let requete = admin
    .from("candidats")
    .select(`
      id,
      personne_id,
      numero_dossier,
      date_inscription,
      statut,
      cout_total_formation,
      categorie_permis,
      statut_dossier,
      personnes!fk_candidats_personne (
        nom,
        prenom,
        email,
        telephone
      )
    `)
    .order("date_inscription", { ascending: false })
    .limit(500);

  if (Object.hasOwn(statuts, filtreStatut)) {
    requete = requete.eq("statut", filtreStatut);
  }

  const { data: candidats, error } = await requete;

  if (error) {
    console.error("Erreur de chargement des candidats :", error);
    throw new Error("Impossible de charger les dossiers des candidats.");
  }

  const liste = candidats || [];

  const candidatIds = liste.map((candidat) => candidat.id);

  const personneIds = [
    ...new Set(liste.map((candidat) => candidat.personne_id)),
  ];

  // 2. Récupérer les états des comptes
  const [profilsResult, paiementsResult] = await Promise.all([
    personneIds.length
      ? admin
          .from("profils")
          .select("id, personne_id, actif")
          .eq("role", "candidat")
          .in("personne_id", personneIds)
      : Promise.resolve({ data: [], error: null }),

    candidatIds.length
      ? admin
          .from("paiements")
          .select("candidat_id, montant")
          .in("candidat_id", candidatIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (profilsResult.error) {
    console.error("Erreur de récupération des profils :", profilsResult.error);
    throw new Error("Impossible de récupérer les états des comptes.");
  }

  if (paiementsResult.error) {
    console.error("Erreur de récupération des paiements :", paiementsResult.error);
    throw new Error("Impossible de récupérer les paiements.");
  }

  // 3. Organiser les données
  const profilsParPersonne = new Map(
    (profilsResult.data || []).map((profil) => [
      profil.personne_id,
      profil,
    ])
  );

  const paiementsParCandidat = new Map();

  for (const paiement of paiementsResult.data || []) {
    const ancienMontant =
      paiementsParCandidat.get(paiement.candidat_id) || 0;

    paiementsParCandidat.set(
      paiement.candidat_id,
      ancienMontant + Number(paiement.montant || 0)
    );
  }

  // 4. Enrichir chaque dossier
  const candidatsEnrichis = liste.map((candidat) => {
    const profil = profilsParPersonne.get(candidat.personne_id) || null;

    const coutTotal = Number(candidat.cout_total_formation || 0);

    const totalPaye =
      paiementsParCandidat.get(candidat.id) || 0;

    return {
      ...candidat,
      profil,
      coutTotal,
      totalPaye,
      solde: coutTotal - totalPaye,
    };
  });

  // 5. Recherche textuelle
  const terme = recherche.toLocaleLowerCase("fr");

  const candidatsFiltres = candidatsEnrichis.filter((candidat) => {
    const personne = candidat.personnes || {};

    const contenu = [
      candidat.numero_dossier,
      personne.nom,
      personne.prenom,
      personne.email,
      personne.telephone,
    ]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase("fr");

    if (terme && !contenu.includes(terme)) {
      return false;
    }

    // Filtre sur l'état du compte
    if (filtreCompte === "actif" && candidat.profil?.actif !== true) {
      return false;
    }

    if (filtreCompte === "desactive" && candidat.profil?.actif !== false) {
      return false;
    }

    if (filtreCompte === "sans_compte" && candidat.profil !== null) {
      return false;
    }

    return true;
  });

  return (
    <div className="space-y-7">

      {/* En-tête */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#0F766E]">
            Administration
          </p>

          <h1 className="mt-2 text-2xl font-bold text-[#101B35] sm:text-3xl">
            Gestion des candidats
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Consultez et gérez les dossiers des candidats de votre auto-école.
          </p>
        </div>

        <Link
          href="/gerant/candidats/nouveau"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
        >
          <Plus size={18} />
          Nouveau candidat
        </Link>
      </section>

      {/* Messages */}
      {params?.created === "1" && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">
          Le candidat a été enregistré et son invitation a été envoyée.
        </div>
      )}

      {params?.deleted === "1" && params?.authCleanup !== "1" && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">
          Le compte, le dossier et l'historique du candidat ont été supprimés définitivement.
        </div>
      )}
      {params?.authCleanup === "1" && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-800">
          Le dossier et son historique ont été supprimés. Le compte Auth correspondant n'a pas pu être supprimé automatiquement ; il doit être vérifié dans Supabase Authentication.
        </div>
      )}

      {/* Nombre de dossiers */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-[#1D4ED8]">
            <Users size={23} />
          </div>

          <div>
            <p className="text-sm text-slate-500">
              Candidats trouvés
            </p>

            <p className="mt-1 text-2xl font-bold text-[#101B35]">
              {candidatsFiltres.length}
            </p>
          </div>
        </div>
      </section>

      {/* Recherche et filtres */}
      <form
        action="/gerant/candidats"
        method="GET"
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm xl:flex-row"
      >
        <div className="relative flex-1">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />

          <input
            type="search"
            name="q"
            defaultValue={recherche}
            placeholder="Nom, prénom, e-mail ou numéro de dossier..."
            className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <select
          name="statut"
          defaultValue={filtreStatut}
          className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#1D4ED8]"
        >
          <option value="">Tous les statuts de formation</option>

          {Object.entries(statuts).map(([value, statut]) => (
            <option key={value} value={value}>
              {statut.label}
            </option>
          ))}
        </select>

        <select
          name="compte"
          defaultValue={filtreCompte}
          className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#1D4ED8]"
        >
          <option value="">Tous les comptes</option>
          <option value="actif">Compte actif</option>
          <option value="desactive">Compte désactivé</option>
          <option value="sans_compte">Sans compte</option>
        </select>

        <button
          type="submit"
          className="rounded-xl bg-[#101B35] px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Rechercher
        </button>
      </form>

      {/* Tableau */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-5">
          <h2 className="font-bold text-[#101B35]">
            Liste des candidats
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Informations administratives et financières.
          </p>
        </div>

        {candidatsFiltres.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-50 text-slate-400">
              <Users size={25} />
            </div>

            <h3 className="mt-4 font-semibold text-[#101B35]">
              {recherche || filtreStatut || filtreCompte
                ? "Aucun candidat correspondant"
                : "Aucun candidat enregistré"}
            </h3>

            <p className="mt-2 text-sm text-slate-500">
              Modifiez les critères de recherche ou enregistrez un nouveau candidat.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1450px] text-left">
              <thead className="bg-slate-50">
                <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-4">Candidat</th>
                  <th className="px-4 py-4">N° dossier</th>
                  <th className="px-4 py-4">Formation</th>
                  <th className="px-4 py-4">Catégorie</th>
                  <th className="px-4 py-4">Dossier</th>
                  <th className="px-4 py-4">Compte</th>
                  <th className="px-4 py-4">Coût total</th>
                  <th className="px-4 py-4">Total payé</th>
                  <th className="px-4 py-4">Solde restant</th>
                  <th className="px-5 py-4 text-right">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {candidatsFiltres.map((candidat) => {
                  const personne = candidat.personnes || {};
                  const statut = statuts[candidat.statut];

                  const compteActif = candidat.profil?.actif === true;
                  const compteDesactive = candidat.profil?.actif === false;

                  const soldeStyle =
                    candidat.solde < 0
                      ? "text-blue-700"
                      : candidat.solde === 0
                        ? "text-emerald-700"
                        : "text-amber-700";

                  const soldeLabel =
                    candidat.solde < 0
                      ? `Crédit ${montantFCFA(Math.abs(candidat.solde))}`
                      : montantFCFA(candidat.solde);

                  return (
                    <tr
                      key={candidat.id}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-4">
                        <p className="text-sm font-semibold text-[#101B35]">
                          {personne.prenom} {personne.nom}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          {personne.email || personne.telephone || "—"}
                        </p>
                      </td>

                      <td className="px-4 py-4 text-sm font-medium text-slate-600">
                        {candidat.numero_dossier}
                        <p className="mt-1 text-[10px] text-slate-400">
                          {dateFr(candidat.date_inscription)}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1.5 text-[11px] font-semibold ${
                            statut?.className || "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {statut?.label || candidat.statut}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-sm font-semibold text-slate-700">{candidat.categorie_permis || "—"}</td>
                      <td className="px-4 py-4">
                        <span className={`inline-flex rounded-full px-2.5 py-1.5 text-[11px] font-semibold ${candidat.statut_dossier === "complet" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                          {candidat.statut_dossier === "complet" ? "Complet" : "Incomplet"}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        {candidat.profil ? (
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1.5 text-[11px] font-semibold ${
                              compteActif
                                ? "bg-emerald-50 text-emerald-700"
                                : compteDesactive
                                  ? "bg-red-50 text-red-700"
                                  : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {compteActif ? "Actif" : "Désactivé"}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">
                            Sans compte
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-4 text-xs font-medium text-slate-600">
                        {montantFCFA(candidat.coutTotal)}
                      </td>

                      <td className="px-4 py-4 text-xs font-semibold text-[#0F766E]">
                        {montantFCFA(candidat.totalPaye)}
                      </td>

                      <td className={`px-4 py-4 text-xs font-bold ${soldeStyle}`}>
                        {soldeLabel}
                      </td>

                      <td className="px-5 py-4 text-right">
                        <Link
                          href={`/gerant/candidats/${candidat.id}`}
                          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#1D4ED8] transition hover:bg-blue-50"
                        >
                          <Eye size={15} />
                          Consulter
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
