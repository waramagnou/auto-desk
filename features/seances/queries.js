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
