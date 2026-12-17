"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireGerant } from "@/features/candidats/server";
import { isUuid } from "@/lib/utils/validation";

export async function supprimerCandidat(formData) {
  const { admin } = await requireGerant();
  const candidatId = String(formData.get("candidatId") || "");

  if (!isUuid(candidatId)) redirect("/gerant/candidats");

  // Cette fonction PostgreSQL supprime, dans une transaction unique,
  // le dossier, les séances, paiements, tentatives et la fiche personne.
  const { data: suppression, error: suppressionError } = await admin.rpc(
    "supprimer_candidat_avec_historique",
    { p_candidat_id: candidatId }
  );

  if (suppressionError) {
    console.error("Suppression complète du candidat :", suppressionError);

    if (suppressionError.message?.includes("PERSONNE_LIEE_MONITEUR")) {
      redirect(`/gerant/candidats/${candidatId}?erreur=suppression_relation`);
    }

    if (suppressionError.message?.includes("CANDIDAT_INTROUVABLE")) {
      redirect("/gerant/candidats?erreur=introuvable");
    }

    redirect(`/gerant/candidats/${candidatId}?erreur=suppression_donnees`);
  }

  // Le profil PostgreSQL a déjà été supprimé par la fonction.
  // Supprimer ensuite le compte Auth. S'il reste une erreur Auth,
  // l'utilisateur ne dispose plus d'un profil AutoDesk et ne peut donc
  // plus accéder aux espaces protégés ; le nettoyage Auth sera signalé.
  const authUserId = suppression?.auth_user_id;
  let authCleanupFailed = false;

  if (authUserId) {
    const { error: authDeleteError } = await admin.auth.admin.deleteUser(
      authUserId,
      false
    );

    if (authDeleteError) {
      authCleanupFailed = true;
      console.error(
        "Le dossier candidat est supprimé, mais le compte Auth doit encore être nettoyé :",
        authDeleteError
      );
    }
  }

  revalidatePath("/gerant/candidats");
  revalidatePath("/gerant");

  if (authCleanupFailed) {
    redirect("/gerant/candidats?deleted=1&authCleanup=1");
  }

  redirect("/gerant/candidats?deleted=1");
}
