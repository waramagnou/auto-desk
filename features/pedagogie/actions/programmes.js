"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { chargerLignesParQuestion, chargerToutesLesLignes, requireGerantPedagogie } from "@/features/pedagogie/server";
import { isUuid } from "@/lib/utils/validation";

function lireDateLocale(value) {
  const texte = String(value || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(texte)) return null;
  // Le projet est utilisé à Lomé (UTC+0). On enregistre donc explicitement UTC.
  const date = new Date(`${texte}:00+00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function genererCodeAcces() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 8 }, () => alphabet[randomInt(0, alphabet.length)]).join("");
}

export async function creerProgrammeExamen(formData) {
  const { admin, userId } = await requireGerantPedagogie();
  const candidatId = String(formData.get("candidatId") || "");
  const titre = String(formData.get("titre") || "Examen blanc du code de la route").trim();
  const debut = lireDateLocale(formData.get("dateHeureDebut"));
  const fin = lireDateLocale(formData.get("dateHeureFin"));

  if (!isUuid(candidatId) || !titre || titre.length > 160 || !debut || !fin || debut < new Date() || fin <= debut || fin <= new Date()) {
    redirect("/gerant/pedagogie/examens?erreur=programme");
  }

  const [candidatResult, configurationResult] = await Promise.all([
    admin.from("candidats").select("id, statut").eq("id", candidatId).maybeSingle(),
    admin.from("configuration_examens_blancs").select("nombre_questions, duree_minutes, seuil_reussite").eq("id", 1).maybeSingle(),
  ]);

  if (candidatResult.error || !candidatResult.data || ["suspendu", "abandonne"].includes(candidatResult.data.statut)) {
    redirect("/gerant/pedagogie/examens?erreur=candidat");
  }
  if (configurationResult.error || !configurationResult.data) {
    redirect("/gerant/pedagogie/examens?erreur=configuration");
  }

  const configuration = configurationResult.data;

  // Vérification serveur : le formulaire ne suffit pas à garantir que la
  // banque contient assez de questions publiées et réellement exploitables.
  const questionsActives = await chargerToutesLesLignes(() => admin
    .from("questions")
    .select("id")
    .eq("actif", true)
    .order("id", { ascending: true }));
  const questionIds = questionsActives.map((item) => item.id);
  let questionsEligibles = 0;
  if (questionIds.length) {
    const [options, bonnes] = await Promise.all([
      chargerLignesParQuestion(admin, "options_reponse", "id, question_id", questionIds),
      chargerLignesParQuestion(admin, "reponses_correctes_questions", "question_id, option_reponse_id", questionIds),
    ]);
    const nombreOptions = new Map();
    const nombreBonnes = new Map();
    for (const option of options) nombreOptions.set(option.question_id, (nombreOptions.get(option.question_id) || 0) + 1);
    for (const bonne of bonnes) nombreBonnes.set(bonne.question_id, (nombreBonnes.get(bonne.question_id) || 0) + 1);
    questionsEligibles = questionsActives.filter((question) =>
      (nombreOptions.get(question.id) || 0) >= 2 &&
      (nombreBonnes.get(question.id) || 0) >= 1
    ).length;
  }

  if (questionsEligibles < configuration.nombre_questions) {
    redirect("/gerant/pedagogie/examens?erreur=banque");
  }

  let dernierCode = "";
  let erreurInsertion = null;

  for (let tentative = 0; tentative < 4; tentative += 1) {
    dernierCode = genererCodeAcces();
    const { error } = await admin.from("examens_blancs_programmes").insert({
      candidat_id: candidatId,
      code_acces: dernierCode,
      titre,
      date_heure_debut: debut.toISOString(),
      date_heure_fin: fin.toISOString(),
      nombre_questions: configuration.nombre_questions,
      duree_minutes: configuration.duree_minutes,
      seuil_reussite: configuration.seuil_reussite,
      actif: true,
      cree_par: userId,
    });

    if (!error) {
      erreurInsertion = null;
      break;
    }
    erreurInsertion = error;
    if (error.code !== "23505") break;
  }

  if (erreurInsertion) {
    console.error("Création du programme d'examen blanc :", erreurInsertion);
    redirect("/gerant/pedagogie/examens?erreur=technique");
  }

  revalidatePath("/gerant/pedagogie/examens");
  revalidatePath("/candidat");
  redirect(`/gerant/pedagogie/examens?programme=cree&code=${dernierCode}`);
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
  redirect("/gerant/pedagogie/examens?desactive=1");
}
