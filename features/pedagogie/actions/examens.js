"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { chargerLignesParQuestion, chargerToutesLesLignes, chargerSnapshotsQuestions, requireCandidatPedagogie } from "@/features/pedagogie/server";
import { BUCKET_ILLUSTRATIONS_QUESTIONS } from "@/features/pedagogie/constants";
import { isUuid } from "@/lib/utils/validation";

function melangerTableau(elements) {
  const copie = [...elements];
  for (let index = copie.length - 1; index > 0; index -= 1) {
    const cible = Math.floor(Math.random() * (index + 1));
    [copie[index], copie[cible]] = [copie[cible], copie[index]];
  }
  return copie;
}

async function chargerQuestionsEligibles(admin) {
  const questions = await chargerToutesLesLignes(() => admin
    .from("questions")
    .select("id, enonce, illustration_path")
    .eq("actif", true)
    .order("id", { ascending: true }));

  const ids = questions.map((item) => item.id);
  if (!ids.length) return [];

  const [options, correctes] = await Promise.all([
    chargerLignesParQuestion(admin, "options_reponse", "id, question_id, texte, position, actif", ids, [["question_id", true], ["position", true]]).then((rows) => rows.filter((row) => row.actif)),
    chargerLignesParQuestion(admin, "reponses_correctes_questions", "question_id, option_reponse_id, actif", ids, [["question_id", true]]).then((rows) => rows.filter((row) => row.actif)),
  ]);

  const optionsCount = new Map();
  const correctCount = new Map();
  for (const option of options) optionsCount.set(option.question_id, (optionsCount.get(option.question_id) || 0) + 1);
  for (const correct of correctes) correctCount.set(correct.question_id, (correctCount.get(correct.question_id) || 0) + 1);

  return questions.filter((question) =>
    (optionsCount.get(question.id) || 0) >= 2 &&
    (correctCount.get(question.id) || 0) >= 1
  );
}

export async function entrerCodeExamen(formData) {
  const { admin, candidat } = await requireCandidatPedagogie();
  const code = String(formData.get("codeAcces") || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");

  if (!/^[A-Z0-9]{8}$/.test(code)) {
    redirect("/candidat/examens?erreur=code");
  }

  const { data: examenActif, error: actifError } = await admin
    .from("tentatives_examens_blancs")
    .select("id")
    .eq("candidat_id", candidat.id)
    .eq("statut", "en_cours")
    .order("debut", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (actifError) redirect("/candidat/examens?erreur=technique");
  if (examenActif) redirect(`/candidat/examens/${examenActif.id}`);

  // Un code désigne un programme partagé. L'accès est ensuite autorisé
  // uniquement aux candidats inscrits dans sa liste de participants.
  const { data: programme, error: programmeError } = await admin
    .from("examens_blancs_programmes")
    .select(
      "id, candidat_id, code_acces, titre, date_heure_debut, date_heure_fin, nombre_questions, duree_minutes, seuil_reussite, actif"
    )
    .eq("code_acces", code)
    .eq("actif", true)
    .maybeSingle();

  if (programmeError || !programme) {
    redirect("/candidat/examens?erreur=code");
  }

  // Compatibilité ascendante : les programmes de la Phase 6 avaient un seul
  // candidat_id. Les nouveaux programmes utilisent examens_blancs_participants.
  let autorise = programme.candidat_id === candidat.id;
  if (!autorise) {
    const { data: participation, error: participationError } = await admin
      .from("examens_blancs_participants")
      .select("id")
      .eq("programme_id", programme.id)
      .eq("candidat_id", candidat.id)
      .maybeSingle();

    if (participationError) {
      console.error("Vérification de l'accès à l'examen :", participationError);
      redirect("/candidat/examens?erreur=technique");
    }
    autorise = Boolean(participation);
  }

  if (!autorise) redirect("/candidat/examens?erreur=code");

  const maintenant = Date.now();
  if (maintenant < new Date(programme.date_heure_debut).getTime()) {
    redirect("/candidat/examens?erreur=trop_tot");
  }
  if (maintenant > new Date(programme.date_heure_fin).getTime()) {
    redirect("/candidat/examens?erreur=expire");
  }

  // La tentative est individuelle même si le code et le programme sont
  // collectifs : chaque candidat dispose de son propre chronomètre et résultat.
  const { data: tentativeExistante, error: tentativeExistanteError } = await admin
    .from("tentatives_examens_blancs")
    .select("id, statut")
    .eq("programme_id", programme.id)
    .eq("candidat_id", candidat.id)
    .maybeSingle();

  if (tentativeExistanteError) {
    redirect("/candidat/examens?erreur=technique");
  }
  if (tentativeExistante) {
    if (tentativeExistante.statut === "en_cours") {
      redirect(`/candidat/examens/${tentativeExistante.id}`);
    }
    redirect(`/candidat/examens/${tentativeExistante.id}/resultat`);
  }

  const { data: questionsProgramme, error: questionsProgrammeError } = await admin
    .from("questions_programmes_examens_blancs")
    .select("question_id, position, enonce_snapshot, illustration_path_snapshot, options_snapshot, bonnes_reponses_snapshot")
    .eq("programme_id", programme.id)
    .order("position", { ascending: true });

  if (questionsProgrammeError) {
    console.error("Lecture du sujet commun de l'examen :", questionsProgrammeError);
    redirect("/candidat/examens?erreur=technique");
  }

  let selection;
  if ((questionsProgramme || []).length >= programme.nombre_questions) {
    // Même ensemble de questions pour tous les participants ; seul l'ordre
    // d'affichage peut changer d'un candidat à l'autre.
    selection = melangerTableau(questionsProgramme)
      .slice(0, programme.nombre_questions)
      .map((item) => ({
        id: item.question_id,
        enonce_snapshot: item.enonce_snapshot,
        illustration_path_snapshot: item.illustration_path_snapshot,
        options_snapshot: item.options_snapshot,
        bonnes_reponses_snapshot: item.bonnes_reponses_snapshot,
      }));
  } else if ((questionsProgramme || []).length === 0) {
    // Compatibilité avec les anciens programmes individuels Phase 6 qui
    // n'avaient pas de sujet figé avant la première tentative.
    const questionsEligibles = await chargerQuestionsEligibles(admin);
    if (questionsEligibles.length < programme.nombre_questions) {
      redirect("/candidat/examens?erreur=banque");
    }
    selection = melangerTableau(questionsEligibles).slice(
      0,
      programme.nombre_questions
    ).map((question) => ({ id: question.id }));
  } else {
    // Un programme récent ne doit jamais être démarré avec un sujet incomplet.
    redirect("/candidat/examens?erreur=banque");
  }
  const idsSansSnapshot = selection.filter((item) =>
    !item.enonce_snapshot || !Array.isArray(item.options_snapshot) || item.options_snapshot.length < 2 ||
    !Array.isArray(item.bonnes_reponses_snapshot) || item.bonnes_reponses_snapshot.length < 1
  ).map((item) => item.id);
  let snapshotsLegacy = [];
  if (idsSansSnapshot.length) {
    try {
      snapshotsLegacy = await chargerSnapshotsQuestions(admin, idsSansSnapshot);
    } catch (snapshotError) {
      console.error("Création de la photographie des questions pour la tentative :", snapshotError);
      redirect("/candidat/examens?erreur=banque");
    }
  }
  const snapshotsLegacyMap = new Map(snapshotsLegacy.map((item) => [item.question_id, item]));
  const selectionAvecSnapshots = selection.map((item) => {
    if (item.enonce_snapshot && Array.isArray(item.options_snapshot) && item.options_snapshot.length >= 2 &&
        Array.isArray(item.bonnes_reponses_snapshot) && item.bonnes_reponses_snapshot.length >= 1) return item;
    const snapshot = snapshotsLegacyMap.get(item.id);
    return snapshot ? { id: item.id, ...snapshot } : null;
  });
  if (selectionAvecSnapshots.some((item) => !item)) {
    redirect("/candidat/examens?erreur=banque");
  }

  const debut = new Date();
  const { data: tentative, error: tentativeError } = await admin
    .from("tentatives_examens_blancs")
    .insert({
      candidat_id: candidat.id,
      programme_id: programme.id,
      debut: debut.toISOString(),
      duree_autorisee_secondes: programme.duree_minutes * 60,
      nombre_questions: selection.length,
      statut: "en_cours",
      seuil_reussite: programme.seuil_reussite,
    })
    .select("id")
    .single();

  if (tentativeError || !tentative) {
    if (tentativeError?.code === "23505") {
      const { data: existante } = await admin
        .from("tentatives_examens_blancs")
        .select("id, statut")
        .eq("programme_id", programme.id)
        .eq("candidat_id", candidat.id)
        .maybeSingle();

      if (existante?.id) {
        redirect(
          existante.statut === "en_cours"
            ? `/candidat/examens/${existante.id}`
            : `/candidat/examens/${existante.id}/resultat`
        );
      }
    }
    console.error("Création de la tentative d'examen :", tentativeError);
    redirect("/candidat/examens?erreur=creation");
  }

  const affectations = selectionAvecSnapshots.map((question, index) => ({
    tentative_id: tentative.id,
    question_id: question.id,
    position: index + 1,
    enonce_snapshot: question.enonce_snapshot,
    illustration_path_snapshot: question.illustration_path_snapshot || null,
    options_snapshot: question.options_snapshot,
    bonnes_reponses_snapshot: question.bonnes_reponses_snapshot,
  }));

  const { error: affectationsError } = await admin
    .from("questions_tentatives_examens_blancs")
    .insert(affectations);

  if (affectationsError) {
    console.error("Enregistrement des questions de l'examen :", affectationsError);
    await admin
      .from("tentatives_examens_blancs")
      .delete()
      .eq("id", tentative.id);
    redirect("/candidat/examens?erreur=creation");
  }

  revalidatePath("/candidat");
  revalidatePath("/candidat/examens");
  redirect(`/candidat/examens/${tentative.id}`);
}

export async function sauvegarderReponseExamen({ tentativeId, questionId, optionIds }) {
  const { admin, candidat } = await requireCandidatPedagogie();

  if (!isUuid(tentativeId) || !isUuid(questionId) || !Array.isArray(optionIds) || optionIds.length > 20 || optionIds.some((id) => !isUuid(id))) {
    return { success: false, message: "Sélection invalide." };
  }

  const { data: tentative, error: tentativeError } = await admin
    .from("tentatives_examens_blancs")
    .select("id, debut, duree_autorisee_secondes, statut")
    .eq("id", tentativeId)
    .eq("candidat_id", candidat.id)
    .maybeSingle();

  if (tentativeError || !tentative) return { success: false, message: "Cet examen est introuvable." };
  if (tentative.statut !== "en_cours") return { success: false, message: "Cet examen est déjà clôturé." };

  const { error } = await admin.rpc("enregistrer_reponses_examen_blanc", {
    p_tentative_id: tentativeId,
    p_question_id: questionId,
    p_option_ids: [...new Set(optionIds)],
  });

  if (error) {
    const message = String(error.message || "");
    if (message.includes("EXAMEN_EXPIRE")) return { success: false, expired: true, message: "Le temps est écoulé." };
    if (message.includes("EXAMEN_NON_ACTIF")) return { success: false, message: "Cet examen est déjà clôturé." };
    console.error("Sauvegarde d'une réponse :", error);
    return { success: false, message: "La réponse n'a pas pu être enregistrée. Réessaie." };
  }

  return { success: true };
}

async function calculerEtEnregistrerResultat(admin, candidatId, tentativeId, statutFinal) {
  const { data: tentative, error: tentativeError } = await admin
    .from("tentatives_examens_blancs")
    .select("id, debut, duree_autorisee_secondes, nombre_questions, statut, seuil_reussite")
    .eq("id", tentativeId)
    .eq("candidat_id", candidatId)
    .maybeSingle();

  if (tentativeError || !tentative) return { success: false, message: "Examen introuvable." };
  if (tentative.statut !== "en_cours") return { success: true, dejaTermine: true };

  const { data: affectations, error: affectationsError } = await admin
    .from("questions_tentatives_examens_blancs")
    .select("question_id, position, bonnes_reponses_snapshot")
    .eq("tentative_id", tentativeId)
    .order("position", { ascending: true });

  if (affectationsError || !affectations?.length) {
    console.error("Lecture des questions de la tentative :", affectationsError);
    return { success: false, message: "Impossible de calculer le résultat de cet examen." };
  }

  const questionIdsLegacy = affectations
    .filter((item) => !Array.isArray(item.bonnes_reponses_snapshot) || item.bonnes_reponses_snapshot.length < 1)
    .map((item) => item.question_id);
  const [choix, correctesLegacy] = await Promise.all([
    // Important pour les examens collectifs : ne lire que les choix de CETTE
    // tentative. D'autres candidats peuvent répondre aux mêmes questions.
    chargerToutesLesLignes(() =>
      admin
        .from("reponses_examens_blancs")
        .select("question_id, option_reponse_id")
        .eq("tentative_id", tentativeId)
        .order("question_id", { ascending: true })
    ),
    questionIdsLegacy.length
      ? chargerLignesParQuestion(
          admin,
          "reponses_correctes_questions",
          "question_id, option_reponse_id, actif",
          questionIdsLegacy,
          [["question_id", true], ["option_reponse_id", true]]
        ).then((rows) => rows.filter((row) => row.actif))
      : Promise.resolve([]),
  ]);

  const choixParQuestion = new Map();
  for (const ligne of choix) {
    const liste = choixParQuestion.get(ligne.question_id) || [];
    liste.push(ligne.option_reponse_id);
    choixParQuestion.set(ligne.question_id, liste);
  }
  const correctesParQuestion = new Map();
  for (const affectation of affectations) {
    const bonnesSnapshot = affectation.bonnes_reponses_snapshot;
    if (Array.isArray(bonnesSnapshot)) {
      correctesParQuestion.set(affectation.question_id, bonnesSnapshot);
    }
  }
  for (const ligne of correctesLegacy) {
    const liste = correctesParQuestion.get(ligne.question_id) || [];
    liste.push(ligne.option_reponse_id);
    correctesParQuestion.set(ligne.question_id, liste);
  }

  let bonnesReponses = 0;
  let questionsRepondues = 0;
  for (const affectation of affectations) {
    const choixQuestion = [...new Set(choixParQuestion.get(affectation.question_id) || [])].sort();
    const bonnesQuestion = [...new Set(correctesParQuestion.get(affectation.question_id) || [])].sort();
    if (choixQuestion.length > 0) questionsRepondues += 1;
    const exacte = bonnesQuestion.length > 0 &&
      choixQuestion.length === bonnesQuestion.length &&
      choixQuestion.every((id, index) => id === bonnesQuestion[index]);
    if (exacte) bonnesReponses += 1;
  }

  const totalQuestions = affectations.length;
  const score = Number(((bonnesReponses / totalQuestions) * 100).toFixed(2));
  const fin = new Date().toISOString();
  const seuil = Number(tentative.seuil_reussite ?? 80);
  const { error: updateError } = await admin
    .from("tentatives_examens_blancs")
    .update({
      fin,
      statut: statutFinal,
      bonnes_reponses: bonnesReponses,
      score_pourcentage: score,
    })
    .eq("id", tentativeId)
    .eq("candidat_id", candidatId)
    .eq("statut", "en_cours");

  if (updateError) {
    console.error("Clôture de la tentative :", updateError);
    return { success: false, message: "Impossible d'enregistrer le résultat." };
  }

  return {
    success: true,
    resultat: {
      bonnesReponses,
      questionsRepondues,
      mauvaisesReponses: questionsRepondues - bonnesReponses,
      sansReponse: totalQuestions - questionsRepondues,
      score,
      seuilReussite: seuil,
      reussi: score >= seuil,
      dureeUtilisee: Math.max(0, Math.floor((new Date(fin).getTime() - new Date(tentative.debut).getTime()) / 1000)),
    },
  };
}

export async function finaliserExamen(tentativeId) {
  const { admin, candidat } = await requireCandidatPedagogie();
  if (!isUuid(tentativeId)) return { success: false, message: "Identifiant d'examen invalide." };

  const { data: tentative, error } = await admin
    .from("tentatives_examens_blancs")
    .select("id, debut, duree_autorisee_secondes, statut")
    .eq("id", tentativeId)
    .eq("candidat_id", candidat.id)
    .maybeSingle();
  if (error || !tentative) return { success: false, message: "Examen introuvable." };
  if (tentative.statut !== "en_cours") {
    revalidatePath(`/candidat/examens/${tentativeId}/resultat`);
    return { success: true, dejaTermine: true };
  }

  const dateLimite = new Date(tentative.debut).getTime() + Number(tentative.duree_autorisee_secondes) * 1000;
  const estExpire = Date.now() >= dateLimite;
  const resultat = await calculerEtEnregistrerResultat(
    admin,
    candidat.id,
    tentativeId,
    estExpire ? "expiree" : "terminee"
  );

  if (resultat.success) {
    revalidatePath("/candidat");
    revalidatePath("/candidat/examens");
    revalidatePath("/candidat/examens/historique");
    revalidatePath(`/candidat/examens/${tentativeId}/resultat`);
  }
  return resultat;
}

export async function obtenirExamenPourCandidat(tentativeId) {
  const { admin, candidat } = await requireCandidatPedagogie();
  if (!isUuid(tentativeId)) return null;

  const { data: tentative, error } = await admin
    .from("tentatives_examens_blancs")
    .select("id, debut, duree_autorisee_secondes, nombre_questions, statut, fin, bonnes_reponses, score_pourcentage, seuil_reussite")
    .eq("id", tentativeId)
    .eq("candidat_id", candidat.id)
    .maybeSingle();
  if (error || !tentative) return null;

  const { data: affectations, error: affectationsError } = await admin
    .from("questions_tentatives_examens_blancs")
    .select("question_id, position, enonce_snapshot, illustration_path_snapshot, options_snapshot")
    .eq("tentative_id", tentativeId)
    .order("position", { ascending: true });
  if (affectationsError) throw new Error("Impossible de charger les questions de l'examen.");

  const lignesLegacy = (affectations || []).filter((item) =>
    !item.enonce_snapshot || !Array.isArray(item.options_snapshot) || item.options_snapshot.length < 2
  );
  const idsLegacy = lignesLegacy.map((item) => item.question_id);
  const [questionsLegacyResult, optionsLegacy, reponsesExistantes] = await Promise.all([
    idsLegacy.length
      ? admin.from("questions").select("id, enonce, illustration_path").in("id", idsLegacy)
      : Promise.resolve({ data: [], error: null }),
    idsLegacy.length
      ? chargerLignesParQuestion(
          admin,
          "options_reponse",
          "id, question_id, texte, position, actif",
          idsLegacy,
          [["question_id", true], ["position", true]]
        ).then((rows) => rows.filter((row) => row.actif))
      : Promise.resolve([]),
    // Ne jamais réafficher les réponses sauvegardées d'une autre tentative.
    chargerToutesLesLignes(() =>
      admin
        .from("reponses_examens_blancs")
        .select("question_id, option_reponse_id")
        .eq("tentative_id", tentativeId)
        .order("question_id", { ascending: true })
    ),
  ]);

  if (questionsLegacyResult.error) {
    console.error("Chargement des éléments d'examen legacy :", questionsLegacyResult.error);
    throw new Error("Impossible de charger le contenu de l'examen.");
  }

  const questionsLegacyMap = new Map((questionsLegacyResult.data || []).map((item) => [item.id, item]));
  const optionsLegacyMap = new Map();
  for (const option of optionsLegacy) {
    const liste = optionsLegacyMap.get(option.question_id) || [];
    liste.push({ id: option.id, texte: option.texte, position: option.position });
    optionsLegacyMap.set(option.question_id, liste);
  }

  const reponsesParQuestion = {};
  for (const ligne of reponsesExistantes) {
    reponsesParQuestion[ligne.question_id] = [...(reponsesParQuestion[ligne.question_id] || []), ligne.option_reponse_id];
  }

  const questions = (affectations || []).map((affectation) => {
    const questionLegacy = questionsLegacyMap.get(affectation.question_id);
    const enonce = affectation.enonce_snapshot || questionLegacy?.enonce;
    const illustrationPath = affectation.illustration_path_snapshot ?? questionLegacy?.illustration_path ?? null;
    const options = Array.isArray(affectation.options_snapshot)
      ? affectation.options_snapshot.map((option) => ({ id: option.id, texte: option.texte, position: option.position }))
      : optionsLegacyMap.get(affectation.question_id) || [];
    if (!enonce) return null;
    let illustrationUrl = null;
    if (illustrationPath) {
      illustrationUrl = admin.storage.from(BUCKET_ILLUSTRATIONS_QUESTIONS)
        .getPublicUrl(illustrationPath).data.publicUrl;
    }
    return {
      id: affectation.question_id,
      position: affectation.position,
      enonce,
      illustrationUrl,
      options,
    };
  }).filter(Boolean);

  return { tentative, questions, reponses: reponsesParQuestion };
}
