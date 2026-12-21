"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireGerant } from "@/features/candidats/server";
import { isValidEmail, isValidIsoDate, isUuid } from "@/lib/utils/validation";

export async function modifierCandidat(formData) {
  const { admin } = await requireGerant();

  const candidatId = String(formData.get("candidatId") || "");

  const urlErreur = `/gerant/candidats/${candidatId}/modifier`;

  if (!isUuid(candidatId)) {
    redirect("/gerant/candidats");
  }

  const nom = String(formData.get("nom") || "").trim();
  const prenom = String(formData.get("prenom") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const telephone = String(formData.get("telephone") || "").trim();
  const adresse = String(formData.get("adresse") || "").trim();
  const dateNaissance = String(formData.get("date_naissance") || "");
  const statut = String(formData.get("statut") || "");
  const coutTotal = Number(formData.get("cout_total_formation") || 0);
  const categoriePermis = String(formData.get("categorie_permis") || "").trim().toUpperCase();
  const statutDossier = String(formData.get("statut_dossier") || "incomplet").trim();
  const categoriesPermisAutorisees = ["A1", "A2", "A3", "B", "C", "D", "E", "F"];
  const statutsDossierAutorises = ["complet", "incomplet"];

  const statutsAutorises = [
    "en_attente",
    "actif",
    "suspendu",
    "formation_terminee",
    "abandonne",
  ];

  if (!nom || !prenom || !email) {
    redirect(`${urlErreur}?erreur=champs`);
  }

  if (!isValidEmail(email)) {
    redirect(`${urlErreur}?erreur=email`);
  }

  if (
    !Number.isFinite(coutTotal) ||
    coutTotal < 0 ||
    !statutsAutorises.includes(statut) ||
    !categoriesPermisAutorisees.includes(categoriePermis) ||
    !statutsDossierAutorises.includes(statutDossier)
  ) {
    redirect(`${urlErreur}?erreur=donnees`);
  }

  if (
    dateNaissance &&
    !isValidIsoDate(dateNaissance)
  ) {
    redirect(`${urlErreur}?erreur=date`);
  }

  // Retrouver le candidat
  const { data: candidat, error: candidatError } = await admin
    .from("candidats")
    .select("id, personne_id")
    .eq("id", candidatId)
    .maybeSingle();

  if (candidatError || !candidat) {
    console.error("Candidat introuvable :", candidatError);
    redirect("/gerant/candidats");
  }

  // Retrouver ses informations actuelles
  const { data: anciennePersonne, error: personneError } = await admin
    .from("personnes")
    .select("nom, prenom, date_naissance, telephone, email, adresse")
    .eq("id", candidat.personne_id)
    .single();

  if (personneError || !anciennePersonne) {
    console.error("Personne introuvable :", personneError);
    redirect(`${urlErreur}?erreur=technique`);
  }

  // Vérifier que l'adresse n'appartient pas à une autre personne
  const { data: doublon, error: doublonError } = await admin
    .from("personnes")
    .select("id")
    .ilike("email", email)
    .neq("id", candidat.personne_id)
    .limit(1)
    .maybeSingle();

  if (doublonError) {
    console.error(doublonError);
    redirect(`${urlErreur}?erreur=technique`);
  }

  if (doublon) {
    redirect(`${urlErreur}?erreur=email_utilise`);
  }

  // Retrouver le compte Auth associé
  const { data: profil, error: profilError } = await admin
    .from("profils")
    .select("id")
    .eq("personne_id", candidat.personne_id)
    .eq("role", "candidat")
    .maybeSingle();

  if (profilError) {
    console.error(profilError);
    redirect(`${urlErreur}?erreur=technique`);
  }

  let ancienEmailAuth = null;
  let emailAuthModifie = false;

  // Modifier l'adresse de connexion si nécessaire
  if (profil) {
    const { data: authData, error: authLookupError } =
      await admin.auth.admin.getUserById(profil.id);

    if (authLookupError || !authData.user) {
      console.error(authLookupError);
      redirect(`${urlErreur}?erreur=compte`);
    }

    ancienEmailAuth = authData.user.email;

    if (ancienEmailAuth?.toLowerCase() !== email) {
      const { error: authUpdateError } =
        await admin.auth.admin.updateUserById(profil.id, {
          email,
          email_confirm: true,
        });

      if (authUpdateError) {
        console.error("Erreur de modification de l'e-mail Auth :", authUpdateError);
        redirect(`${urlErreur}?erreur=email_auth`);
      }

      emailAuthModifie = true;
    }
  }

  const nouvellesDonneesPersonne = {
    nom,
    prenom,
    date_naissance: dateNaissance || null,
    telephone: telephone || null,
    email,
    adresse: adresse || null,
  };

  // Mettre à jour les informations personnelles
  const { error: updatePersonneError } = await admin
    .from("personnes")
    .update(nouvellesDonneesPersonne)
    .eq("id", candidat.personne_id);

  if (updatePersonneError) {
    console.error(updatePersonneError);

    if (emailAuthModifie) {
      await admin.auth.admin.updateUserById(profil.id, {
        email: ancienEmailAuth,
        email_confirm: true,
      });
    }

    redirect(`${urlErreur}?erreur=modification`);
  }

  // Mettre à jour les informations du dossier
  const { error: updateCandidatError } = await admin
    .from("candidats")
    .update({
      statut,
      cout_total_formation: coutTotal,
      categorie_permis: categoriePermis,
      statut_dossier: statutDossier,
    })
    .eq("id", candidatId);

  if (updateCandidatError) {
    console.error(updateCandidatError);

    // Restaurer les informations personnelles en cas d'échec
    await admin
      .from("personnes")
      .update(anciennePersonne)
      .eq("id", candidat.personne_id);

    if (emailAuthModifie) {
      await admin.auth.admin.updateUserById(profil.id, {
        email: ancienEmailAuth,
        email_confirm: true,
      });
    }

    if (updateCandidatError.code === "23514" && String(updateCandidatError.message || "").includes("COUT_INFERIEUR_AUX_PAIEMENTS")) {
      redirect(`${urlErreur}?erreur=cout_inferieur_paiements`);
    }
    redirect(`${urlErreur}?erreur=modification`);
  }

  revalidatePath("/gerant/candidats");
  revalidatePath(`/gerant/candidats/${candidatId}`);

  redirect(`/gerant/candidats/${candidatId}?updated=1`);
}
