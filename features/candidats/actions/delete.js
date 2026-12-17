"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireGerant } from "@/features/candidats/server";
import { isUuid } from "@/lib/utils/validation";

export async function supprimerCandidat(formData) {
  const { admin } = await requireGerant();

  const candidatId = String(formData.get("candidatId") || "");

  if (!isUuid(candidatId)) {
    redirect("/gerant/candidats");
  }

  // 1. Vérifier que le dossier existe
  const { data: candidat, error: candidatError } = await admin
    .from("candidats")
    .select("id, personne_id, numero_dossier")
    .eq("id", candidatId)
    .maybeSingle();

  if (candidatError || !candidat) {
    console.error("Dossier introuvable :", candidatError);
    redirect("/gerant/candidats");
  }

  // 2. Compter les enregistrements qui empêchent une suppression
  const compter = (table, colonne, valeur) =>
    admin
      .from(table)
      .select("id", { count: "exact", head: true })
      .eq(colonne, valeur);

  const [
    seancesResult,
    paiementsResult,
    examensResult,
    moniteursResult,
  ] = await Promise.all([
    compter("seances_conduite", "candidat_id", candidatId),
    compter("paiements", "candidat_id", candidatId),
    compter("tentatives_examens_blancs", "candidat_id", candidatId),
    compter("moniteurs", "personne_id", candidat.personne_id),
  ]);

  const resultats = [
    seancesResult,
    paiementsResult,
    examensResult,
    moniteursResult,
  ];

  if (resultats.some((resultat) => resultat.error)) {
    console.error("Erreur de vérification de l'historique :", resultats);
    redirect(`/gerant/candidats/${candidatId}?erreur=verification_suppression`);
  }

  const nombreSeances = seancesResult.count || 0;
  const nombrePaiements = paiementsResult.count || 0;
  const nombreExamens = examensResult.count || 0;
  const nombreMoniteurs = moniteursResult.count || 0;

  // 3. Protéger les dossiers qui possèdent un historique
  if (
    nombreSeances > 0 ||
    nombrePaiements > 0 ||
    nombreExamens > 0 ||
    nombreMoniteurs > 0
  ) {
    redirect(
      `/gerant/candidats/${candidatId}?erreur=suppression_historique`
    );
  }

  // 4. Rechercher le compte candidat associé
  const { data: profil, error: profilError } = await admin
    .from("profils")
    .select("id")
    .eq("personne_id", candidat.personne_id)
    .eq("role", "candidat")
    .maybeSingle();

  if (profilError) {
    console.error("Erreur de recherche du compte :", profilError);
    redirect(`/gerant/candidats/${candidatId}?erreur=suppression_compte`);
  }

  // 5. Supprimer définitivement le compte Auth.
  // Le profil associé sera supprimé par ON DELETE CASCADE.
  if (profil) {
    const { error: authDeleteError } =
      await admin.auth.admin.deleteUser(profil.id, false);

    if (authDeleteError) {
      console.error("Erreur de suppression du compte Auth :", authDeleteError);
      redirect(`/gerant/candidats/${candidatId}?erreur=suppression_compte`);
    }
  }

  // 6. Supprimer le dossier candidat
  const { error: candidatDeleteError } = await admin
    .from("candidats")
    .delete()
    .eq("id", candidatId);

  if (candidatDeleteError) {
    console.error("Erreur de suppression du dossier :", candidatDeleteError);

    redirect(
      `/gerant/candidats/${candidatId}?erreur=suppression_dossier`
    );
  }

  // 7. Supprimer sa fiche personnelle
  const { error: personneDeleteError } = await admin
    .from("personnes")
    .delete()
    .eq("id", candidat.personne_id);

  if (personneDeleteError) {
    console.error("Erreur de suppression de la personne :", personneDeleteError);

    redirect(
      `/gerant/candidats/${candidatId}?erreur=suppression_personne`
    );
  }

  revalidatePath("/gerant/candidats");

  redirect("/gerant/candidats?deleted=1");
}
