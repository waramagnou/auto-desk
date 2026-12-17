"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireGerant } from "@/features/moniteurs/server";
import { isUuid } from "@/lib/utils/validation";

export async function supprimerMoniteur(formData) {
  const { admin } = await requireGerant();

  const moniteurId = String(formData.get("moniteurId") || "");
  if (!isUuid(moniteurId)) redirect("/gerant/moniteurs");

  const { data: moniteur, error: moniteurError } = await admin
    .from("moniteurs")
    .select("id, personne_id, numero_matricule")
    .eq("id", moniteurId)
    .maybeSingle();

  if (moniteurError || !moniteur) {
    console.error("Dossier moniteur introuvable :", moniteurError);
    redirect("/gerant/moniteurs");
  }

  // Préserver l'historique de conduite : un moniteur ayant des séances
  // ne peut pas être supprimé définitivement.
  const { count: sessionsCount, error: sessionsError } = await admin
    .from("seances_conduite")
    .select("id", { count: "exact", head: true })
    .eq("moniteur_id", moniteurId);

  if (sessionsError) {
    console.error("Vérification des séances du moniteur :", sessionsError);
    redirect(`/gerant/moniteurs/${moniteurId}?erreur=verification_suppression`);
  }

  if ((sessionsCount || 0) > 0) {
    redirect(`/gerant/moniteurs/${moniteurId}?erreur=suppression_historique`);
  }

  const { data: profile, error: profileError } = await admin
    .from("profils")
    .select("id")
    .eq("personne_id", moniteur.personne_id)
    .eq("role", "moniteur")
    .maybeSingle();

  if (profileError) {
    console.error(profileError);
    redirect(`/gerant/moniteurs/${moniteurId}?erreur=suppression_compte`);
  }

  // Supprimer Auth déclenche ON DELETE CASCADE sur profils.
  if (profile) {
    const { error: deleteAuthError } =
      await admin.auth.admin.deleteUser(profile.id, false);

    if (deleteAuthError) {
      console.error("Suppression du compte Auth moniteur :", deleteAuthError);
      redirect(`/gerant/moniteurs/${moniteurId}?erreur=suppression_compte`);
    }
  }

  const { error: deleteMoniteurError } = await admin
    .from("moniteurs")
    .delete()
    .eq("id", moniteurId);

  if (deleteMoniteurError) {
    console.error("Suppression du dossier moniteur :", deleteMoniteurError);
    redirect(`/gerant/moniteurs/${moniteurId}?erreur=suppression_dossier`);
  }

  const { error: deletePersonError } = await admin
    .from("personnes")
    .delete()
    .eq("id", moniteur.personne_id);

  if (deletePersonError) {
    console.error("Suppression de la fiche personnelle :", deletePersonError);
    redirect(`/gerant/moniteurs/${moniteurId}?erreur=suppression_personne`);
  }

  revalidatePath("/gerant/moniteurs");
  redirect("/gerant/moniteurs?deleted=1");
}
