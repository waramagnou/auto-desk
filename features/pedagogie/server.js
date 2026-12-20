import "server-only";

import { redirect } from "next/navigation";
import { requireRole } from "@/features/auth/server";

export async function requireGerantPedagogie() {
  return requireRole("gerant");
}

export async function requireCandidatPedagogie() {
  const contexte = await requireRole("candidat");
  const { data: candidat, error } = await contexte.admin
    .from("candidats")
    .select("id, personne_id, numero_dossier, statut, cout_total_formation")
    .eq("personne_id", contexte.profile.personne_id)
    .maybeSingle();

  if (error) {
    console.error("Chargement du dossier candidat pour les examens :", error);
    throw new Error("Impossible de charger le dossier du candidat.");
  }

  if (!candidat || candidat.statut === "suspendu" || candidat.statut === "abandonne") {
    redirect("/connexion");
  }

  return { ...contexte, candidat };
}

/**
 * Lit une table par pages afin de ne pas dépendre de la limite de lignes
 * configurée dans l'API Supabase/PostgREST.
 */
export async function chargerToutesLesLignes(creerRequete, taillePage = 500) {
  const lignes = [];
  for (let debut = 0; ; debut += taillePage) {
    const { data, error } = await creerRequete().range(debut, debut + taillePage - 1);
    if (error) throw error;
    const page = data || [];
    lignes.push(...page);
    if (page.length < taillePage) break;
  }
  return lignes;
}

/**
 * Récupère les enregistrements rattachés à une banque de questions volumineuse.
 * Le découpage des identifiants évite les requêtes IN excessivement longues.
 */
export async function chargerLignesParQuestion(
  admin,
  table,
  colonnes,
  questionIds,
  ordres = []
) {
  const lignes = [];
  const tailleLot = 150;

  for (let debut = 0; debut < questionIds.length; debut += tailleLot) {
    const ids = questionIds.slice(debut, debut + tailleLot);
    const page = await chargerToutesLesLignes(() => {
      let requete = admin.from(table).select(colonnes).in("question_id", ids);
      for (const [colonne, croissant] of ordres) {
        requete = requete.order(colonne, { ascending: croissant });
      }
      return requete;
    });
    lignes.push(...page);
  }

  return lignes;
}



/**
 * Charge une version figée des questions publiées : énoncé, illustration,
 * propositions et identifiants des bonnes réponses. Les clés restent côté
 * serveur et ne sont jamais renvoyées au navigateur candidat.
 */
export async function chargerSnapshotsQuestions(admin, questionIds) {
  const ids = [...new Set((questionIds || []).filter(Boolean))];
  if (!ids.length) return [];

  const questions = await chargerToutesLesLignes(() => admin
    .from("questions")
    .select("id, enonce, illustration_path")
    .in("id", ids)
    .eq("actif", true));

  const [options, bonnesReponses] = await Promise.all([
    chargerLignesParQuestion(admin, "options_reponse", "id, question_id, texte, position, actif", ids, [["question_id", true], ["position", true]]),
    chargerLignesParQuestion(admin, "reponses_correctes_questions", "question_id, option_reponse_id, actif", ids, [["question_id", true]]),
  ]);

  const optionsParQuestion = new Map();
  for (const option of options.filter((item) => item.actif)) {
    const liste = optionsParQuestion.get(option.question_id) || [];
    liste.push({ id: option.id, texte: option.texte, position: option.position });
    optionsParQuestion.set(option.question_id, liste);
  }

  const bonnesParQuestion = new Map();
  for (const bonne of bonnesReponses.filter((item) => item.actif)) {
    const liste = bonnesParQuestion.get(bonne.question_id) || [];
    liste.push(bonne.option_reponse_id);
    bonnesParQuestion.set(bonne.question_id, liste);
  }

  const questionsMap = new Map(questions.map((item) => [item.id, item]));
  return ids.map((id) => {
    const question = questionsMap.get(id);
    const optionsSnapshot = optionsParQuestion.get(id) || [];
    const bonnesSnapshot = bonnesParQuestion.get(id) || [];
    if (!question || optionsSnapshot.length < 2 || bonnesSnapshot.length < 1) return null;
    return {
      question_id: id,
      enonce_snapshot: question.enonce,
      illustration_path_snapshot: question.illustration_path || null,
      options_snapshot: optionsSnapshot,
      bonnes_reponses_snapshot: [...new Set(bonnesSnapshot)],
    };
  }).filter(Boolean);
}
