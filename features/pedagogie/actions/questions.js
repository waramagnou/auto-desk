"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireGerantPedagogie } from "@/features/pedagogie/server";
import {
  BUCKET_ILLUSTRATIONS_QUESTIONS,
  TAILLE_MAX_IMAGE,
  TYPES_IMAGE_AUTORISES,
} from "@/features/pedagogie/constants";
import { isUuid } from "@/lib/utils/validation";

function lireOptions(formData) {
  let options;
  try {
    options = JSON.parse(String(formData.get("optionsJson") || "[]"));
  } catch {
    return null;
  }

  if (!Array.isArray(options) || options.length < 2 || options.length > 20) return null;
  const normalisees = options.map((option) => ({
    texte: String(option?.texte || "").trim(),
    correcte: option?.correcte === true,
  }));

  if (normalisees.some((option) => !option.texte || option.texte.length > 1000)) return null;
  if (!normalisees.some((option) => option.correcte)) return null;
  return normalisees;
}

async function questionUtiliseeDansUnExamen(admin, questionId) {
  const [tentativesResult, programmesResult] = await Promise.all([
    admin
      .from("questions_tentatives_examens_blancs")
      .select("question_id")
      .eq("question_id", questionId)
      .limit(1),
    admin
      .from("questions_programmes_examens_blancs")
      .select("question_id")
      .eq("question_id", questionId)
      .limit(1),
  ]);

  if (tentativesResult.error || programmesResult.error) {
    console.error(
      "Vérification de l'historique des examens :",
      tentativesResult.error || programmesResult.error
    );
    throw new Error("Impossible de vérifier l'historique de cette question.");
  }
  return (tentativesResult.data || []).length > 0 ||
    (programmesResult.data || []).length > 0;
}

async function televerserIllustration(admin, file, questionId) {
  if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) return null;
  if (!TYPES_IMAGE_AUTORISES.includes(file.type) || file.size > TAILLE_MAX_IMAGE) {
    return { error: "image" };
  }

  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const chemin = `questions/${questionId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await admin.storage
    .from(BUCKET_ILLUSTRATIONS_QUESTIONS)
    .upload(chemin, await file.arrayBuffer(), {
      contentType: file.type,
      cacheControl: "31536000",
      upsert: false,
    });

  if (error) {
    console.error("Téléversement de l'illustration :", error);
    return { error: "storage" };
  }
  return { chemin };
}

export async function enregistrerQuestion(formData) {
  const { admin } = await requireGerantPedagogie();
  const id = String(formData.get("id") || "");
  const enonce = String(formData.get("enonce") || "").trim();
  const explication = String(formData.get("explication") || "").trim();
  const actif = String(formData.get("actif") || "") === "true";
  const options = lireOptions(formData);
  const fichier = formData.get("illustration");
  const retirerIllustration = String(formData.get("retirerIllustration") || "") === "true";
  const base = id ? `/gerant/pedagogie/questions/${id}/modifier` : "/gerant/pedagogie/questions/nouveau";

  if (id && !isUuid(id)) redirect("/gerant/pedagogie/questions?erreur=identifiant");
  if (!enonce || enonce.length > 8000 || !options) redirect(`${base}?erreur=champs`);
  if (fichier && typeof fichier.arrayBuffer === "function" && fichier.size > 0 &&
      (!TYPES_IMAGE_AUTORISES.includes(fichier.type) || fichier.size > TAILLE_MAX_IMAGE)) {
    redirect(`${base}?erreur=image`);
  }

  let questionId = id;
  let ancienneIllustration = null;
  const estNouvelle = !id;

  if (id) {
    const utilisee = await questionUtiliseeDansUnExamen(admin, id);
    if (utilisee) redirect(`${base}?erreur=historique`);

    const { data: questionExistante, error } = await admin
      .from("questions")
      .select("id, illustration_path")
      .eq("id", id)
      .maybeSingle();
    if (error || !questionExistante) redirect("/gerant/pedagogie/questions?erreur=introuvable");
    ancienneIllustration = questionExistante.illustration_path;

    const { error: desactivationError } = await admin
      .from("questions")
      .update({ actif: false })
      .eq("id", id);
    if (desactivationError) {
      console.error("Mise en brouillon avant modification :", desactivationError);
      redirect(`${base}?erreur=technique`);
    }
  } else {
    const { data, error } = await admin
      .from("questions")
      .insert({
        enonce,
        explication: explication || null,
        illustration_path: null,
        actif: false,
      })
      .select("id")
      .single();

    if (error || !data) {
      console.error("Création de question :", error);
      redirect(`${base}?erreur=technique`);
    }
    questionId = data.id;
  }

  let nouveauChemin = null;
  if (fichier && typeof fichier.arrayBuffer === "function" && fichier.size > 0) {
    const televersement = await televerserIllustration(admin, fichier, questionId);
    if (televersement?.error) redirect(`${base}?erreur=${televersement.error}`);
    nouveauChemin = televersement?.chemin || null;
  }

  const cheminFinal = nouveauChemin || (retirerIllustration ? null : ancienneIllustration);
  const { error: contenuError } = await admin
    .from("questions")
    .update({
      enonce,
      explication: explication || null,
      illustration_path: cheminFinal,
      actif: false,
    })
    .eq("id", questionId);

  if (contenuError) {
    console.error("Mise à jour du contenu de la question :", contenuError);
    if (nouveauChemin) await admin.storage.from(BUCKET_ILLUSTRATIONS_QUESTIONS).remove([nouveauChemin]);
    redirect(`${base}?erreur=technique`);
  }

  const { error: suppressionOptionsError } = await admin
    .from("options_reponse")
    .delete()
    .eq("question_id", questionId);

  if (suppressionOptionsError) {
    console.error("Remplacement des propositions :", suppressionOptionsError);
    if (nouveauChemin) await admin.storage.from(BUCKET_ILLUSTRATIONS_QUESTIONS).remove([nouveauChemin]);
    redirect(`${base}?erreur=historique`);
  }

  const { data: optionsInserees, error: optionsError } = await admin
    .from("options_reponse")
    .insert(options.map((option, index) => ({
      question_id: questionId,
      texte: option.texte,
      position: index + 1,
    })))
    .select("id, position");

  if (optionsError || !optionsInserees) {
    console.error("Enregistrement des propositions :", optionsError);
    redirect(`${base}?erreur=options`);
  }

  const positionsCorrectes = new Set(options.map((option, index) => option.correcte ? index + 1 : null).filter(Boolean));
  const reponsesCorrectes = optionsInserees
    .filter((option) => positionsCorrectes.has(option.position))
    .map((option) => ({ question_id: questionId, option_reponse_id: option.id }));

  const { error: correctesError } = await admin
    .from("reponses_correctes_questions")
    .insert(reponsesCorrectes);

  if (correctesError) {
    console.error("Enregistrement des bonnes réponses :", correctesError);
    redirect(`${base}?erreur=correction`);
  }

  if (actif) {
    const { error: publicationError } = await admin
      .from("questions")
      .update({ actif: true })
      .eq("id", questionId);
    if (publicationError) {
      console.error("Publication de la question :", publicationError);
      redirect(`${base}?erreur=publication`);
    }
  }

  if (ancienneIllustration && (nouveauChemin || retirerIllustration)) {
    const { error: suppressionImageError } = await admin.storage
      .from(BUCKET_ILLUSTRATIONS_QUESTIONS)
      .remove([ancienneIllustration]);
    if (suppressionImageError) console.error("Suppression de l'ancienne illustration :", suppressionImageError);
  }

  revalidatePath("/gerant/pedagogie/questions");
  revalidatePath("/gerant/pedagogie/examens");
  revalidatePath("/candidat");
  if (!estNouvelle) revalidatePath(base);
  redirect("/gerant/pedagogie/questions?enregistre=1");
}

export async function changerPublicationQuestion(formData) {
  const { admin } = await requireGerantPedagogie();
  const id = String(formData.get("id") || "");
  const actif = String(formData.get("actif") || "") === "true";
  if (!isUuid(id)) redirect("/gerant/pedagogie/questions?erreur=identifiant");

  if (actif) {
    const [optionsResult, correctesResult] = await Promise.all([
      admin.from("options_reponse").select("id", { count: "exact", head: true }).eq("question_id", id),
      admin.from("reponses_correctes_questions").select("option_reponse_id", { count: "exact", head: true }).eq("question_id", id),
    ]);
    if (optionsResult.error || correctesResult.error || (optionsResult.count || 0) < 2 || (correctesResult.count || 0) < 1) {
      redirect("/gerant/pedagogie/questions?erreur=question_incomplete");
    }
  }

  const { error } = await admin.from("questions").update({ actif }).eq("id", id);
  if (error) {
    console.error("Changement de publication :", error);
    redirect("/gerant/pedagogie/questions?erreur=publication");
  }

  revalidatePath("/gerant/pedagogie/questions");
  revalidatePath("/gerant/pedagogie/examens");
  redirect("/gerant/pedagogie/questions?etat=1");
}
