"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { requireGerantPedagogie } from "@/features/pedagogie/server";
import {
  BUCKET_ILLUSTRATIONS_QUESTIONS,
  TAILLE_MAX_IMAGE,
  TYPES_IMAGE_AUTORISES,
} from "@/features/pedagogie/constants";
import { isUuid } from "@/lib/utils/validation";

function lireOptions(formData) {
  // Format principal : deux séries de champs cachés, un texte et un booléen
  // par proposition. Cela évite de dépendre d'un unique champ JSON caché.
  const textes = formData.getAll("optionTexte");
  const corrections = formData.getAll("optionCorrecte");
  let optionsBrutes = [];

  if (textes.length > 0 || corrections.length > 0) {
    if (textes.length !== corrections.length) {
      return { options: null, erreur: "correspondance" };
    }
    optionsBrutes = textes.map((texte, index) => ({
      texte: String(texte ?? ""),
      correcte: corrections[index],
    }));
  } else {
    // Compatibilité avec les formulaires déjà ouverts utilisant optionsJson.
    try {
      const valeur = String(formData.get("optionsJson") || "[]");
      optionsBrutes = JSON.parse(valeur);
    } catch {
      return { options: null, erreur: "format" };
    }
  }

  if (!Array.isArray(optionsBrutes) || optionsBrutes.length < 2 || optionsBrutes.length > 20) {
    return { options: null, erreur: "nombre" };
  }

  const normalisees = optionsBrutes.map((option) => {
    const valeurCorrecte = option?.correcte;
    const correcte = valeurCorrecte === true ||
      valeurCorrecte === 1 ||
      ["true", "1", "on", "yes"].includes(String(valeurCorrecte).toLowerCase());
    return {
      texte: String(option?.texte || "").trim(),
      correcte,
    };
  });

  if (normalisees.some((option) => !option.texte || option.texte.length > 1000)) {
    return { options: null, erreur: "texte" };
  }
  if (!normalisees.some((option) => option.correcte)) {
    return { options: null, erreur: "bonne_reponse" };
  }
  return { options: normalisees, erreur: null };
}

async function televerserIllustration(admin, file, questionId) {
  if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) return null;
  if (!TYPES_IMAGE_AUTORISES.includes(file.type) || file.size > TAILLE_MAX_IMAGE) {
    return { error: "image" };
  }

  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const chemin = `questions/${questionId}/${randomUUID()}.${extension}`;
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

/**
 * Une validation du formulaire crée ou met à jour directement une question
 * publiée. La transaction SQL conserve les identifiants historiques des
 * options au lieu de supprimer des lignes liées à d'anciennes réponses.
 */
export async function enregistrerQuestion(formData) {
  const { admin } = await requireGerantPedagogie();
  const id = String(formData.get("id") || "");
  const enonce = String(formData.get("enonce") || "").trim();
  const explication = String(formData.get("explication") || "").trim();
  const lectureOptions = lireOptions(formData);
  const options = lectureOptions.options;
  const fichier = formData.get("illustration");
  const retirerIllustration = String(formData.get("retirerIllustration") || "") === "true";
  const base = id ? `/gerant/pedagogie/questions/${id}/modifier` : "/gerant/pedagogie/questions/nouveau";

  if (id && !isUuid(id)) redirect("/gerant/pedagogie/questions?erreur=identifiant");
  if (!enonce || enonce.length > 8000 || !options) {
    console.error("Formulaire QCM invalide avant publication :", {
      enoncePresent: Boolean(enonce),
      nombrePropositions: formData.getAll("optionTexte").length || (() => {
        try { return JSON.parse(String(formData.get("optionsJson") || "[]")).length; }
        catch { return -1; }
      })(),
      nombreBonnesReponses: options ? options.filter((option) => option.correcte).length : 0,
      cause: lectureOptions.erreur || "enonce_invalide",
    });
    redirect(`${base}?erreur=champs&cause=${encodeURIComponent(lectureOptions.erreur || "enonce")}`);
  }
  if (fichier && typeof fichier.arrayBuffer === "function" && fichier.size > 0 &&
      (!TYPES_IMAGE_AUTORISES.includes(fichier.type) || fichier.size > TAILLE_MAX_IMAGE)) {
    redirect(`${base}?erreur=image`);
  }

  const questionId = id || randomUUID();
  let ancienneIllustration = null;

  if (id) {
    const { data: questionExistante, error } = await admin
      .from("questions")
      .select("id, illustration_path")
      .eq("id", id)
      .maybeSingle();
    if (error || !questionExistante) redirect("/gerant/pedagogie/questions?erreur=introuvable");
    ancienneIllustration = questionExistante.illustration_path;
  }

  let nouveauChemin = null;
  if (fichier && typeof fichier.arrayBuffer === "function" && fichier.size > 0) {
    const televersement = await televerserIllustration(admin, fichier, questionId);
    if (televersement?.error) redirect(`${base}?erreur=${televersement.error}`);
    nouveauChemin = televersement?.chemin || null;
  }

  const cheminFinal = nouveauChemin || (retirerIllustration ? null : ancienneIllustration);
  const { data: questionEnregistree, error: enregistrementError } = await admin.rpc(
    "enregistrer_question_publiee_auto_desk",
    {
      p_question_id: questionId,
      p_enonce: enonce,
      p_explication: explication || null,
      p_illustration_path: cheminFinal,
      p_options: options,
    }
  );

  if (enregistrementError || !questionEnregistree) {
    console.error("Échec SQL lors de la publication de la question :", {
      code: enregistrementError?.code || "RPC_SANS_RESULTAT",
      message: enregistrementError?.message || "La fonction SQL n'a retourné aucun identifiant.",
      details: enregistrementError?.details || null,
      hint: enregistrementError?.hint || null,
      status: enregistrementError?.status || null,
    });
    if (nouveauChemin) {
      const { error: cleanupError } = await admin.storage
        .from(BUCKET_ILLUSTRATIONS_QUESTIONS)
        .remove([nouveauChemin]);
      if (cleanupError) console.error("Nettoyage de l'illustration après échec SQL :", cleanupError);
    }
    const message = String(enregistrementError?.message || "");
    if (message.includes("QUESTION_SANS_REPONSE_CORRECTE") || message.includes("QUESTION_SANS_BONNE_REPONSE")) {
      redirect(`${base}?erreur=champs&cause=bonne_reponse`);
    }
    if (message.includes("QUESTION_OPTIONS_INVALIDES")) {
      redirect(`${base}?erreur=champs&cause=options_sql`);
    }
    if (message.includes("QUESTION_INTROUVABLE")) redirect("/gerant/pedagogie/questions?erreur=introuvable");
    const code = String(enregistrementError?.code || "rpc").replace(/[^a-zA-Z0-9_]/g, "").slice(0, 20);
    redirect(`${base}?erreur=publication&code=${encodeURIComponent(code)}`);
  }

  if (ancienneIllustration && (nouveauChemin || retirerIllustration)) {
    const [programmeImage, tentativeImage] = await Promise.all([
      admin.from("questions_programmes_examens_blancs")
        .select("programme_id", { count: "exact", head: true })
        .eq("illustration_path_snapshot", ancienneIllustration),
      admin.from("questions_tentatives_examens_blancs")
        .select("tentative_id", { count: "exact", head: true })
        .eq("illustration_path_snapshot", ancienneIllustration),
    ]);
    if (programmeImage.error || tentativeImage.error) {
      console.error("Vérification des références historiques à l'illustration :", programmeImage.error || tentativeImage.error);
    } else if ((programmeImage.count || 0) === 0 && (tentativeImage.count || 0) === 0) {
      const { error: suppressionImageError } = await admin.storage
        .from(BUCKET_ILLUSTRATIONS_QUESTIONS)
        .remove([ancienneIllustration]);
      if (suppressionImageError) {
        console.error("Suppression de l'ancienne illustration :", suppressionImageError);
      }
    }
  }

  revalidatePath("/gerant/pedagogie/questions");
  revalidatePath("/gerant/pedagogie/examens");
  revalidatePath("/candidat");
  if (id) revalidatePath(base);
  redirect("/gerant/pedagogie/questions?enregistre=1");
}
