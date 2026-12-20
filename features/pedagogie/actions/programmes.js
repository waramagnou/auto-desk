"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  chargerLignesParQuestion,
  chargerToutesLesLignes,
  chargerSnapshotsQuestions,
  requireGerantPedagogie,
} from "@/features/pedagogie/server";
import { isUuid } from "@/lib/utils/validation";

function lireDateLocale(value) {
  const texte = String(value || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(texte)) return null;
  // L'application utilise l'heure locale de Lomé (UTC+0).
  const date = new Date(`${texte}:00+00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function genererCodeAcces() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 8 }, () =>
    alphabet[randomInt(0, alphabet.length)]
  ).join("");
}

function melangerTableau(elements) {
  const copie = [...elements];
  for (let index = copie.length - 1; index > 0; index -= 1) {
    const cible = randomInt(0, index + 1);
    [copie[index], copie[cible]] = [copie[cible], copie[index]];
  }
  return copie;
}

export async function creerProgrammeExamen(formData) {
  const { admin, userId } = await requireGerantPedagogie();
  const candidatIds = [...new Set(
    formData
      .getAll("candidatIds")
      .map((value) => String(value || ""))
      .filter(isUuid)
  )];
  const titre = String(
    formData.get("titre") || "Examen blanc du code de la route"
  ).trim();
  const debut = lireDateLocale(formData.get("dateHeureDebut"));
  const fin = lireDateLocale(formData.get("dateHeureFin"));

  if (
    candidatIds.length === 0 ||
    !titre ||
    titre.length > 160 ||
    !debut ||
    !fin ||
    debut < new Date() ||
    fin <= debut ||
    fin <= new Date()
  ) {
    redirect("/gerant/pedagogie/examens?erreur=programme");
  }

  // Un candidat doit être en formation et posséder un compte candidat actif.
  const { data: candidatsSelectionnes, error: candidatsError } = await admin
    .from("candidats")
    .select("id, personne_id, statut")
    .in("id", candidatIds)
    .eq("statut", "actif");

  if (candidatsError || !candidatsSelectionnes?.length) {
    console.error("Vérification des candidats de l'examen :", candidatsError);
    redirect("/gerant/pedagogie/examens?erreur=candidats");
  }

  const personneIds = candidatsSelectionnes.map((item) => item.personne_id);
  const { data: profilsActifs, error: profilsError } = await admin
    .from("profils")
    .select("personne_id")
    .in("personne_id", personneIds)
    .eq("role", "candidat")
    .eq("actif", true);

  if (profilsError) {
    console.error("Vérification des comptes candidats :", profilsError);
    redirect("/gerant/pedagogie/examens?erreur=candidats");
  }

  const personnesAvecCompte = new Set(
    (profilsActifs || []).map((item) => item.personne_id)
  );
  const candidatsEligibles = candidatsSelectionnes.filter((item) =>
    personnesAvecCompte.has(item.personne_id)
  );

  if (candidatsEligibles.length !== candidatIds.length) {
    redirect("/gerant/pedagogie/examens?erreur=candidats");
  }

  const { data: configuration, error: configurationError } = await admin
    .from("configuration_examens_blancs")
    .select("nombre_questions, duree_minutes, seuil_reussite")
    .eq("id", 1)
    .maybeSingle();

  if (configurationError || !configuration) {
    console.error("Configuration de l'examen :", configurationError);
    redirect("/gerant/pedagogie/examens?erreur=configuration");
  }

  // Vérification de la banque : seules les questions réellement publiables
  // peuvent être utilisées dans une session collective.
  const questionsActives = await chargerToutesLesLignes(() =>
    admin
      .from("questions")
      .select("id")
      .eq("actif", true)
      .order("id", { ascending: true })
  );
  const questionIds = questionsActives.map((item) => item.id);
  let questionsEligibles = [];

  if (questionIds.length) {
    const [options, bonnes] = await Promise.all([
      chargerLignesParQuestion(admin, "options_reponse", "id, question_id, actif", questionIds).then((rows) => rows.filter((row) => row.actif)),
      chargerLignesParQuestion(
        admin,
        "reponses_correctes_questions",
        "question_id, option_reponse_id, actif",
        questionIds
      ).then((rows) => rows.filter((row) => row.actif)),
    ]);
    const nombreOptions = new Map();
    const nombreBonnes = new Map();

    for (const option of options) {
      nombreOptions.set(
        option.question_id,
        (nombreOptions.get(option.question_id) || 0) + 1
      );
    }
    for (const bonne of bonnes) {
      nombreBonnes.set(
        bonne.question_id,
        (nombreBonnes.get(bonne.question_id) || 0) + 1
      );
    }

    questionsEligibles = questionsActives
      .filter(
        (question) =>
          (nombreOptions.get(question.id) || 0) >= 2 &&
          (nombreBonnes.get(question.id) || 0) >= 1
      )
      .map((question) => question.id);
  }

  if (questionsEligibles.length < configuration.nombre_questions) {
    redirect("/gerant/pedagogie/examens?erreur=banque");
  }

  // Le sujet est figé dès la planification : tous les participants auront le
  // même ensemble de questions, avec un ordre individuel éventuellement mélangé.
  const questionsDuProgramme = melangerTableau(questionsEligibles).slice(
    0,
    configuration.nombre_questions
  );
  const snapshots = await chargerSnapshotsQuestions(admin, questionsDuProgramme);
  const snapshotsParQuestion = new Map(snapshots.map((item) => [item.question_id, item]));
  if (snapshots.length !== questionsDuProgramme.length) {
    console.error("Certaines questions ne sont plus publiables au moment de la planification.");
    redirect("/gerant/pedagogie/examens?erreur=banque");
  }

  let codeAcces = "";
  let programme = null;
  let erreurInsertion = null;

  for (let essai = 0; essai < 5; essai += 1) {
    codeAcces = genererCodeAcces();
    const { data, error } = await admin
      .from("examens_blancs_programmes")
      .insert({
        // NULL désigne un programme collectif. Les inscrits sont dans la table
        // examens_blancs_participants. Les anciens programmes individuels
        // conservent leur candidat_id.
        candidat_id: null,
        code_acces: codeAcces,
        titre,
        date_heure_debut: debut.toISOString(),
        date_heure_fin: fin.toISOString(),
        nombre_questions: configuration.nombre_questions,
        duree_minutes: configuration.duree_minutes,
        seuil_reussite: configuration.seuil_reussite,
        actif: true,
        cree_par: userId,
      })
      .select("id")
      .single();

    if (!error && data?.id) {
      programme = data;
      erreurInsertion = null;
      break;
    }

    erreurInsertion = error || new Error("Le programme n'a pas été créé.");
    if (error?.code !== "23505") break;
  }

  if (erreurInsertion || !programme) {
    console.error("Création du programme d'examen blanc :", erreurInsertion);
    redirect("/gerant/pedagogie/examens?erreur=technique");
  }

  const questionsProgramme = questionsDuProgramme.map((questionId, index) => {
    const snapshot = snapshotsParQuestion.get(questionId);
    return {
      programme_id: programme.id,
      question_id: questionId,
      position: index + 1,
      enonce_snapshot: snapshot.enonce_snapshot,
      illustration_path_snapshot: snapshot.illustration_path_snapshot,
      options_snapshot: snapshot.options_snapshot,
      bonnes_reponses_snapshot: snapshot.bonnes_reponses_snapshot,
    };
  });
  const { error: questionsProgrammeError } = await admin
    .from("questions_programmes_examens_blancs")
    .insert(questionsProgramme);

  if (questionsProgrammeError) {
    console.error("Enregistrement du sujet commun de l'examen :", questionsProgrammeError);
    const { error: cleanupError } = await admin
      .from("examens_blancs_programmes")
      .delete()
      .eq("id", programme.id);
    if (cleanupError) console.error("Nettoyage du programme incomplet :", cleanupError);
    redirect("/gerant/pedagogie/examens?erreur=questions");
  }

  const participants = candidatsEligibles.map((candidat) => ({
    programme_id: programme.id,
    candidat_id: candidat.id,
  }));

  const { error: participantsError } = await admin
    .from("examens_blancs_participants")
    .insert(participants);

  if (participantsError) {
    console.error("Ajout des participants à l'examen :", participantsError);
    const { error: cleanupError } = await admin
      .from("examens_blancs_programmes")
      .delete()
      .eq("id", programme.id);
    if (cleanupError) console.error("Nettoyage du programme incomplet :", cleanupError);
    redirect("/gerant/pedagogie/examens?erreur=participants");
  }

  revalidatePath("/gerant/pedagogie/examens");
  revalidatePath("/candidat");
  revalidatePath("/candidat/examens");
  redirect(
    `/gerant/pedagogie/examens?programme=cree&code=${codeAcces}&participants=${candidatsEligibles.length}`
  );
}

export async function desactiverProgrammeExamen(formData) {
  const { admin } = await requireGerantPedagogie();
  const id = String(formData.get("id") || "");
  if (!isUuid(id)) redirect("/gerant/pedagogie/examens?erreur=identifiant");

  const { error } = await admin
    .from("examens_blancs_programmes")
    .update({ actif: false, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    console.error("Désactivation d'un code d'examen :", error);
    redirect("/gerant/pedagogie/examens?erreur=technique");
  }

  revalidatePath("/gerant/pedagogie/examens");
  revalidatePath("/candidat/examens");
  redirect("/gerant/pedagogie/examens?desactive=1");
}
