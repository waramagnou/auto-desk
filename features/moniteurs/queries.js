import "server-only";

/**
 * Charge le dossier du moniteur et les candidats qui lui sont attribués.
 * Une attribution existe dès qu'un candidat est lié à une séance de conduite
 * ou inscrit à un cours théorique assuré par ce moniteur.
 */
export async function chargerCandidatsAffectesMoniteur(admin, moniteurId) {
  if (!moniteurId) return [];

  const [seancesResult, coursResult] = await Promise.all([
    admin
      .from("seances_conduite")
      .select("candidat_id")
      .eq("moniteur_id", moniteurId),
    admin
      .from("cours_theoriques")
      .select("id")
      .eq("moniteur_id", moniteurId),
  ]);

  if (seancesResult.error || coursResult.error) {
    console.error(
      "Récupération des affectations du moniteur :",
      seancesResult.error || coursResult.error
    );
    throw new Error("Impossible de charger les candidats attribués à ce moniteur.");
  }

  const idsCours = (coursResult.data || []).map((item) => item.id);
  const participantsResult = idsCours.length
    ? await admin
        .from("cours_theoriques_participants")
        .select("candidat_id")
        .in("cours_id", idsCours)
    : { data: [], error: null };

  if (participantsResult.error) {
    console.error("Participants des cours du moniteur :", participantsResult.error);
    throw new Error("Impossible de charger les participants des cours théoriques.");
  }

  const candidatIds = [...new Set([
    ...(seancesResult.data || []).map((item) => item.candidat_id),
    ...(participantsResult.data || []).map((item) => item.candidat_id),
  ].filter(Boolean))];

  if (!candidatIds.length) return [];

  const candidatsResult = await admin
    .from("candidats")
    .select("id, personne_id, numero_dossier, date_inscription, statut, categorie_permis, statut_dossier")
    .in("id", candidatIds)
    .order("date_inscription", { ascending: false });

  if (candidatsResult.error) {
    console.error("Dossiers des candidats attribués :", candidatsResult.error);
    throw new Error("Impossible de charger les dossiers des candidats attribués.");
  }

  const personneIds = [...new Set((candidatsResult.data || []).map((item) => item.personne_id).filter(Boolean))];
  const personnesResult = personneIds.length
    ? await admin
        .from("personnes")
        .select("id, nom, prenom, date_naissance, telephone, email, adresse")
        .in("id", personneIds)
    : { data: [], error: null };

  if (personnesResult.error) {
    console.error("Informations personnelles des candidats attribués :", personnesResult.error);
    throw new Error("Impossible de charger les coordonnées des candidats.");
  }

  const personnes = new Map((personnesResult.data || []).map((item) => [item.id, item]));
  return (candidatsResult.data || [])
    .map((candidat) => ({
      ...candidat,
      personne: personnes.get(candidat.personne_id) || {},
    }))
    .sort((a, b) => {
      const nomA = `${a.personne.prenom || ""} ${a.personne.nom || ""}`.trim();
      const nomB = `${b.personne.prenom || ""} ${b.personne.nom || ""}`.trim();
      return nomA.localeCompare(nomB, "fr");
    });
}

/** Charge uniquement les tentatives terminées des candidats attribués. */
export async function chargerResultatsExamensMoniteur(admin, candidats) {
  const candidatsParId = new Map((candidats || []).map((item) => [item.id, item]));
  const candidatIds = [...candidatsParId.keys()];
  if (!candidatIds.length) return [];

  const tentatives = [];
  const tailleLot = 150;
  for (let debutLot = 0; debutLot < candidatIds.length; debutLot += tailleLot) {
    const ids = candidatIds.slice(debutLot, debutLot + tailleLot);
    for (let debut = 0; ; debut += 500) {
      const { data, error } = await admin
        .from("tentatives_examens_blancs")
        .select("id, candidat_id, programme_id, debut, fin, statut, nombre_questions, bonnes_reponses, score_pourcentage, seuil_reussite")
        .in("candidat_id", ids)
        .neq("statut", "en_cours")
        .order("debut", { ascending: false })
        .range(debut, debut + 499);

      if (error) {
        console.error("Résultats des examens des candidats attribués :", error);
        throw new Error("Impossible de charger les résultats des examens blancs.");
      }

      const page = data || [];
      tentatives.push(...page);
      if (page.length < 500) break;
    }
  }

  const programmeIds = [...new Set(tentatives.map((item) => item.programme_id).filter(Boolean))];
  const programmesParId = new Map();
  for (let debut = 0; debut < programmeIds.length; debut += tailleLot) {
    const ids = programmeIds.slice(debut, debut + tailleLot);
    const { data, error } = await admin
      .from("examens_blancs_programmes")
      .select("id, titre")
      .in("id", ids);

    if (error) {
      console.error("Titres des examens blancs :", error);
      throw new Error("Impossible de charger les intitulés des examens.");
    }
    for (const programme of data || []) programmesParId.set(programme.id, programme);
  }

  return tentatives
    .map((tentative) => ({
      ...tentative,
      candidat: candidatsParId.get(tentative.candidat_id) || null,
      programme: programmesParId.get(tentative.programme_id) || null,
    }))
    .sort((a, b) => new Date(b.debut || 0).getTime() - new Date(a.debut || 0).getTime());
}
