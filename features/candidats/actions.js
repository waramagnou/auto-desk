
"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireGerant } from "./server";

export async function creerCandidat(formData) {
  // Toujours vérifier le rôle avant toute opération administrative.
  const { admin } = await requireGerant();

  const nom = String(formData.get("nom") || "").trim();
  const prenom = String(formData.get("prenom") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const telephone = String(formData.get("telephone") || "").trim();
  const adresse = String(formData.get("adresse") || "").trim();
  const dateNaissance = String(formData.get("date_naissance") || "");

  const montantBrut = String(
    formData.get("cout_total_formation") || "0"
  ).trim();

  const coutTotal = Number(montantBrut);

  // Validation des informations
  if (!nom || !prenom || !email) {
    redirect("/gerant/candidats/nouveau?erreur=champs");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    redirect("/gerant/candidats/nouveau?erreur=email");
  }

  if (!Number.isFinite(coutTotal) || coutTotal < 0) {
    redirect("/gerant/candidats/nouveau?erreur=montant");
  }

  if (
    dateNaissance &&
    !/^\d{4}-\d{2}-\d{2}$/.test(dateNaissance)
  ) {
    redirect("/gerant/candidats/nouveau?erreur=date");
  }

  // Éviter de réutiliser une adresse déjà enregistrée dans personnes.
  const { data: personneExistante, error: personneCheckError } = await admin
    .from("personnes")
    .select("id")
    .ilike("email", email)
    .limit(1)
    .maybeSingle();

  if (personneCheckError) {
    console.error(personneCheckError);
    redirect("/gerant/candidats/nouveau?erreur=technique");
  }

  if (personneExistante) {
    redirect("/gerant/candidats/nouveau?erreur=email");
  }

  // Créer le compte et envoyer l'invitation.
  
    const appUrl = process.env.APP_URL || "http://localhost:3000";

    const { data: invitation, error: invitationError } =
    await admin.auth.admin.inviteUserByEmail(email, {
        data: {
        nom,
        prenom,
        role: "candidat",
        },
        redirectTo: `${appUrl}/auth/confirm`,
    });


  if (invitationError || !invitation?.user?.id) {
    console.error("Erreur lors de l'envoi de l'invitation candidat :", invitationError);
    redirect("/gerant/candidats/nouveau?erreur=invitation");
  }

  const userId = invitation.user.id;

  let personneId = null;
  let candidatId = null;

  try {
    // 1. Créer la personne.
    const { data: personne, error: insertPersonneError } = await admin
      .from("personnes")
      .insert({
        nom,
        prenom,
        email,
        telephone: telephone || null,
        adresse: adresse || null,
        date_naissance: dateNaissance || null,
      })
      .select("id")
      .single();

    if (insertPersonneError) throw insertPersonneError;

    personneId = personne.id;

    // 2. Créer le dossier candidat.
    const { data: candidat, error: insertCandidatError } = await admin
      .from("candidats")
      .insert({
        personne_id: personneId,
        cout_total_formation: coutTotal,
      })
      .select("id, numero_dossier")
      .single();

    if (insertCandidatError) throw insertCandidatError;

    candidatId = candidat.id;

    // 3. Associer le compte Auth à la personne.
    const { error: insertProfilError } = await admin
      .from("profils")
      .insert({
        id: userId,
        personne_id: personneId,
        role: "candidat",
        actif: true,
      });

    if (insertProfilError) throw insertProfilError;

  } catch (error) {
    console.error("Erreur de création du dossier :", error);

    // Compensation si une opération échoue après l'invitation.
    if (candidatId) {
      await admin.from("candidats").delete().eq("id", candidatId);
    }

    // Supprimer le compte Auth (et son éventuel profil).
    const { error: deleteUserError } =
      await admin.auth.admin.deleteUser(userId);

    if (deleteUserError) {
      console.error("Erreur de nettoyage du compte Auth :", deleteUserError);
    }

    if (personneId) {
      await admin.from("personnes").delete().eq("id", personneId);
    }

    redirect("/gerant/candidats/nouveau?erreur=creation");
  }

  revalidatePath("/gerant/candidats");

  redirect("/gerant/candidats?created=1");
}


export async function modifierCandidat(formData) {
  const { admin } = await requireGerant();

  const candidatId = String(formData.get("candidatId") || "");

  const urlErreur = `/gerant/candidats/${candidatId}/modifier`;

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(candidatId)) {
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

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    redirect(`${urlErreur}?erreur=email`);
  }

  if (
    !Number.isFinite(coutTotal) ||
    coutTotal < 0 ||
    !statutsAutorises.includes(statut)
  ) {
    redirect(`${urlErreur}?erreur=donnees`);
  }

  if (
    dateNaissance &&
    !/^\d{4}-\d{2}-\d{2}$/.test(dateNaissance)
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

    redirect(`${urlErreur}?erreur=modification`);
  }

  revalidatePath("/gerant/candidats");
  revalidatePath(`/gerant/candidats/${candidatId}`);

  redirect(`/gerant/candidats/${candidatId}?updated=1`);
}


export async function changerActivationCandidat(formData) {
  const { admin } = await requireGerant();

  const candidatId = String(formData.get("candidatId") || "");
  const activeValue = String(formData.get("actif") || "");

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(candidatId) ||
    !["true", "false"].includes(activeValue)
  ) {
    redirect("/gerant/candidats");
  }

  const nouvelleActivation = activeValue === "true";

  // Vérifier que le dossier existe
  const { data: candidat, error: candidatError } = await admin
    .from("candidats")
    .select("id, personne_id")
    .eq("id", candidatId)
    .maybeSingle();

  if (candidatError || !candidat) {
    console.error(candidatError);
    redirect("/gerant/candidats");
  }

  // Retrouver le compte associé
  const { data: profil, error: profilError } = await admin
    .from("profils")
    .select("id, actif")
    .eq("personne_id", candidat.personne_id)
    .eq("role", "candidat")
    .maybeSingle();

  if (profilError || !profil) {
    console.error(profilError);
    redirect(`/gerant/candidats/${candidatId}?erreur=compte`);
  }

  if (profil.actif === nouvelleActivation) {
    redirect(`/gerant/candidats/${candidatId}`);
  }

  // Bloquer ou réautoriser l'authentification Supabase
  const { error: authError } = await admin.auth.admin.updateUserById(
    profil.id,
    {
      ban_duration: nouvelleActivation ? "none" : "876000h",
    }
  );

  if (authError) {
    console.error("Erreur de modification de l'accès Auth :", authError);
    redirect(`/gerant/candidats/${candidatId}?erreur=activation`);
  }

  // Mettre à jour le statut d'activation du profil
  const { error: profilUpdateError } = await admin
    .from("profils")
    .update({ actif: nouvelleActivation })
    .eq("id", profil.id);

  if (profilUpdateError) {
    console.error(profilUpdateError);

    // Restaurer l'état précédent du compte Auth
    await admin.auth.admin.updateUserById(profil.id, {
      ban_duration: profil.actif ? "none" : "876000h",
    });

    redirect(`/gerant/candidats/${candidatId}?erreur=activation`);
  }

  revalidatePath("/gerant/candidats");
  revalidatePath(`/gerant/candidats/${candidatId}`);

  redirect(
    `/gerant/candidats/${candidatId}?compte=${
      nouvelleActivation ? "active" : "desactive"
    }`
  );
}



export async function supprimerCandidat(formData) {
  const { admin } = await requireGerant();

  const candidatId = String(formData.get("candidatId") || "");

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(candidatId)
  ) {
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
