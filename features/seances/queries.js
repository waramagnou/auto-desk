import "server-only";

/** Charge les ressources disponibles pour les formulaires de planification. */
export async function chargerOptionsSeance(admin) {
  const [candidatsResult, moniteursResult, vehiculesResult] = await Promise.all([
    admin
      .from("candidats")
      .select("id, personne_id, numero_dossier, statut")
      .in("statut", ["actif", "en_attente"])
      .order("date_inscription", { ascending: false }),
    admin
      .from("moniteurs")
      .select("id, personne_id, numero_matricule")
      .order("numero_matricule", { ascending: true }),
    admin
      .from("vehicules")
      .select("id, immatriculation, marque, modele, statut")
      .eq("statut", "disponible")
      .order("immatriculation", { ascending: true }),
  ]);

  for (const result of [candidatsResult, moniteursResult, vehiculesResult]) {
    if (result.error) {
      console.error("Chargement des ressources de séance :", result.error);
      throw new Error("Impossible de charger les ressources de planification.");
    }
  }

  const candidats = candidatsResult.data || [];
  const tousLesMoniteurs = moniteursResult.data || [];
  const personneIdsMoniteurs = [...new Set(tousLesMoniteurs.map((item) => item.personne_id).filter(Boolean))];
  const profilsMoniteursResult = personneIdsMoniteurs.length
    ? await admin
        .from("profils")
        .select("personne_id")
        .eq("role", "moniteur")
        .eq("actif", true)
        .in("personne_id", personneIdsMoniteurs)
    : { data: [], error: null };

  if (profilsMoniteursResult.error) {
    console.error("Chargement des comptes moniteurs actifs :", profilsMoniteursResult.error);
    throw new Error("Impossible de vérifier les comptes moniteurs actifs.");
  }

  const personnesIdsActifs = new Set((profilsMoniteursResult.data || []).map((item) => item.personne_id));
  const moniteurs = tousLesMoniteurs.filter((item) => personnesIdsActifs.has(item.personne_id));
  const personneIds = [
    ...new Set([
      ...candidats.map((item) => item.personne_id),
      ...moniteurs.map((item) => item.personne_id),
    ]),
  ];

  const personnesResult = personneIds.length
    ? await admin
        .from("personnes")
        .select("id, nom, prenom")
        .in("id", personneIds)
    : { data: [], error: null };

  if (personnesResult.error) {
    console.error("Chargement des identités pour les séances :", personnesResult.error);
    throw new Error("Impossible de charger les identités des ressources.");
  }

  const personnes = new Map(
    (personnesResult.data || []).map((personne) => [personne.id, personne])
  );

  return {
    candidats: candidats.map((candidat) => {
      const personne = personnes.get(candidat.personne_id) || {};
      return {
        ...candidat,
        label: `${personne.prenom || ""} ${personne.nom || ""}`.trim() +
          ` — ${candidat.numero_dossier}`,
      };
    }),
    moniteurs: moniteurs.map((moniteur) => {
      const personne = personnes.get(moniteur.personne_id) || {};
      return {
        ...moniteur,
        label: `${personne.prenom || ""} ${personne.nom || ""}`.trim() +
          ` — ${moniteur.numero_matricule}`,
      };
    }),
    vehicules: vehiculesResult.data || [],
  };
}

export function formatDateTimeForInput(value) {
  if (!value) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
}

export async function enrichirSeances(admin, seances) {
  const candidatIds = [...new Set(seances.map((item) => item.candidat_id))];
  const moniteurIds = [...new Set(seances.map((item) => item.moniteur_id))];
  const vehiculeIds = [...new Set(seances.map((item) => item.vehicule_id))];

  const [candidatsResult, moniteursResult, vehiculesResult] = await Promise.all([
    candidatIds.length
      ? admin.from("candidats").select("id, numero_dossier, personne_id").in("id", candidatIds)
      : Promise.resolve({ data: [], error: null }),
    moniteurIds.length
      ? admin.from("moniteurs").select("id, numero_matricule, personne_id").in("id", moniteurIds)
      : Promise.resolve({ data: [], error: null }),
    vehiculeIds.length
      ? admin.from("vehicules").select("id, immatriculation, marque, modele").in("id", vehiculeIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  for (const result of [candidatsResult, moniteursResult, vehiculesResult]) {
    if (result.error) {
      console.error("Enrichissement des séances :", result.error);
      throw new Error("Impossible de charger les informations liées aux séances.");
    }
  }

  const personneIds = [...new Set([
    ...(candidatsResult.data || []).map((item) => item.personne_id),
    ...(moniteursResult.data || []).map((item) => item.personne_id),
  ])];
  const personnesResult = personneIds.length
    ? await admin.from("personnes").select("id, nom, prenom").in("id", personneIds)
    : { data: [], error: null };

  if (personnesResult.error) {
    console.error("Enrichissement des personnes des séances :", personnesResult.error);
    throw new Error("Impossible de charger les personnes associées aux séances.");
  }

  const personnes = new Map((personnesResult.data || []).map((item) => [item.id, item]));
  const candidats = new Map((candidatsResult.data || []).map((item) => [item.id, {
    ...item,
    personne: personnes.get(item.personne_id) || {},
  }]));
  const moniteurs = new Map((moniteursResult.data || []).map((item) => [item.id, {
    ...item,
    personne: personnes.get(item.personne_id) || {},
  }]));
  const vehicules = new Map((vehiculesResult.data || []).map((item) => [item.id, item]));

  return seances.map((seance) => ({
    ...seance,
    candidat: candidats.get(seance.candidat_id) || null,
    moniteur: moniteurs.get(seance.moniteur_id) || null,
    vehicule: vehicules.get(seance.vehicule_id) || null,
  }));
}

/** Charge et enrichit les cours théoriques avec leur moniteur et les candidats inscrits. */
export async function enrichirCoursTheoriques(admin, cours) {
  if (!cours.length) return [];

  const coursIds = [...new Set(cours.map((item) => item.id))];
  const moniteurIds = [...new Set(cours.map((item) => item.moniteur_id).filter(Boolean))];
  const [participantsResult, moniteursResult] = await Promise.all([
    admin.from("cours_theoriques_participants")
      .select("id, cours_id, candidat_id")
      .in("cours_id", coursIds),
    admin.from("moniteurs")
      .select("id, personne_id, numero_matricule")
      .in("id", moniteurIds),
  ]);

  if (participantsResult.error || moniteursResult.error) {
    console.error("Chargement des participants des cours théoriques :", participantsResult.error || moniteursResult.error);
    throw new Error("Impossible de charger les participants des cours théoriques.");
  }

  const participantRows = participantsResult.data || [];
  const candidatIds = [...new Set(participantRows.map((item) => item.candidat_id))];
  const moniteurs = moniteursResult.data || [];
  const candidatsResult = candidatIds.length
    ? await admin.from("candidats").select("id, personne_id, numero_dossier").in("id", candidatIds)
    : { data: [], error: null };

  if (candidatsResult.error) {
    console.error("Chargement des candidats des cours théoriques :", candidatsResult.error);
    throw new Error("Impossible de charger les candidats des cours théoriques.");
  }

  const personneIds = [...new Set([
    ...moniteurs.map((item) => item.personne_id),
    ...(candidatsResult.data || []).map((item) => item.personne_id),
  ].filter(Boolean))];
  const personnesResult = personneIds.length
    ? await admin.from("personnes").select("id, nom, prenom").in("id", personneIds)
    : { data: [], error: null };

  if (personnesResult.error) {
    console.error("Identités des participants aux cours :", personnesResult.error);
    throw new Error("Impossible de charger les identités des participants aux cours.");
  }

  const personnes = new Map((personnesResult.data || []).map((item) => [item.id, item]));
  const moniteursMap = new Map(moniteurs.map((item) => [item.id, {
    ...item,
    personne: personnes.get(item.personne_id) || {},
  }]));
  const candidatsMap = new Map((candidatsResult.data || []).map((item) => [item.id, {
    ...item,
    personne: personnes.get(item.personne_id) || {},
  }]));
  const participantsParCours = new Map();

  for (const participant of participantRows) {
    const liste = participantsParCours.get(participant.cours_id) || [];
    const candidat = candidatsMap.get(participant.candidat_id);
    if (candidat) liste.push(candidat);
    participantsParCours.set(participant.cours_id, liste);
  }

  return cours.map((item) => ({
    ...item,
    moniteur: moniteursMap.get(item.moniteur_id) || null,
    participants: participantsParCours.get(item.id) || [],
  }));
}

/** Ressources du formulaire de programmation d'un cours théorique. */
export async function chargerOptionsCoursTheorique(admin) {
  const [candidatsResult, moniteursResult] = await Promise.all([
    admin.from("candidats")
      .select("id, personne_id, numero_dossier, statut")
      .eq("statut", "actif")
      .order("date_inscription", { ascending: false }),
    admin.from("moniteurs")
      .select("id, personne_id, numero_matricule")
      .order("numero_matricule", { ascending: true }),
  ]);

  if (candidatsResult.error || moniteursResult.error) {
    console.error("Ressources de cours théorique :", candidatsResult.error || moniteursResult.error);
    throw new Error("Impossible de charger les ressources du cours théorique.");
  }

  const candidats = candidatsResult.data || [];
  const tousLesMoniteurs = moniteursResult.data || [];
  const personneIds = [...new Set([
    ...candidats.map((item) => item.personne_id),
    ...tousLesMoniteurs.map((item) => item.personne_id),
  ].filter(Boolean))];
  const [profilsResult, personnesResult] = await Promise.all([
    personneIds.length
      ? admin.from("profils").select("personne_id, role").eq("role", "candidat").eq("actif", true).in("personne_id", personneIds)
      : Promise.resolve({ data: [], error: null }),
    personneIds.length
      ? admin.from("personnes").select("id, nom, prenom").in("id", personneIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const profilsMoniteursResult = personneIds.length
    ? await admin.from("profils").select("personne_id").eq("role", "moniteur").eq("actif", true).in("personne_id", personneIds)
    : { data: [], error: null };

  for (const result of [profilsResult, personnesResult, profilsMoniteursResult]) {
    if (result.error) {
      console.error("Vérification des comptes du cours théorique :", result.error);
      throw new Error("Impossible de vérifier les comptes actifs des participants.");
    }
  }

  const profilsCandidats = new Set((profilsResult.data || []).map((item) => item.personne_id));
  const profilsMoniteurs = new Set((profilsMoniteursResult.data || []).map((item) => item.personne_id));
  const personnes = new Map((personnesResult.data || []).map((item) => [item.id, item]));

  return {
    candidats: candidats.filter((item) => profilsCandidats.has(item.personne_id)).map((item) => {
      const personne = personnes.get(item.personne_id) || {};
      return { ...item, label: `${personne.prenom || ""} ${personne.nom || ""}`.trim() + ` — ${item.numero_dossier}` };
    }),
    moniteurs: tousLesMoniteurs.filter((item) => profilsMoniteurs.has(item.personne_id)).map((item) => {
      const personne = personnes.get(item.personne_id) || {};
      return { ...item, label: `${personne.prenom || ""} ${personne.nom || ""}`.trim() + ` — ${item.numero_matricule}` };
    }),
  };
}
