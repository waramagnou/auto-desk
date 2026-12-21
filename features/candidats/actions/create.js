"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireGerant } from "@/features/candidats/server";
import { isValidEmail, isValidIsoDate } from "@/lib/utils/validation";

export async function creerCandidat(formData) {
  const { admin } = await requireGerant();

  const nom = String(formData.get("nom") || "").trim();
  const prenom = String(formData.get("prenom") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const telephone = String(formData.get("telephone") || "").trim();
  const adresse = String(formData.get("adresse") || "").trim();
  const dateNaissance = String(formData.get("date_naissance") || "");
  const coutTotal = Number(String(formData.get("cout_total_formation") || "0").trim());
  const categoriePermis = String(formData.get("categorie_permis") || "").trim().toUpperCase();
  const statutDossier = String(formData.get("statut_dossier") || "incomplet").trim();
  const categoriesPermisAutorisees = ["A1", "A2", "A3", "B", "C", "D", "E", "F"];
  const statutsDossierAutorises = ["complet", "incomplet"];

  const baseUrl = "/gerant/candidats/nouveau";

  if (!nom || !prenom || !email) redirect(`${baseUrl}?erreur=champs`);
  if (!isValidEmail(email)) redirect(`${baseUrl}?erreur=email`);
  if (!Number.isFinite(coutTotal) || coutTotal < 0) redirect(`${baseUrl}?erreur=montant`);
  if (!categoriesPermisAutorisees.includes(categoriePermis) || !statutsDossierAutorises.includes(statutDossier)) redirect(`${baseUrl}?erreur=inscription`);
  if (!isValidIsoDate(dateNaissance)) redirect(`${baseUrl}?erreur=date`);

  const { data: existingPerson, error: existingPersonError } = await admin
    .from("personnes")
    .select("id")
    .ilike("email", email)
    .limit(1)
    .maybeSingle();

  if (existingPersonError) {
    console.error("Vérification de l'adresse du candidat :", existingPersonError);
    redirect(`${baseUrl}?erreur=technique`);
  }

  if (existingPerson) redirect(`${baseUrl}?erreur=email`);

  const appUrl = (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
  const { data: invitation, error: invitationError } =
    await admin.auth.admin.inviteUserByEmail(email, {
      data: { nom, prenom, role: "candidat" },
      redirectTo: `${appUrl}/auth/confirm`,
    });

  if (invitationError || !invitation?.user?.id) {
    console.error("Invitation du candidat :", invitationError);
    redirect(`${baseUrl}?erreur=invitation`);
  }

  const userId = invitation.user.id;
  let personneId = null;
  let candidatId = null;

  try {
    const { data: personne, error: personneError } = await admin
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

    if (personneError) throw personneError;
    personneId = personne.id;

    const { data: candidat, error: candidatError } = await admin
      .from("candidats")
      .insert({
        personne_id: personneId,
        cout_total_formation: coutTotal,
        categorie_permis: categoriePermis,
        statut_dossier: statutDossier,
      })
      .select("id")
      .single();

    if (candidatError) throw candidatError;
    candidatId = candidat.id;

    const { error: profilError } = await admin.from("profils").insert({
      id: userId,
      personne_id: personneId,
      role: "candidat",
      actif: true,
    });

    if (profilError) throw profilError;
  } catch (error) {
    console.error("Création du dossier candidat :", error);

    if (candidatId) {
      const { error: cleanupCandidateError } = await admin
        .from("candidats")
        .delete()
        .eq("id", candidatId);
      if (cleanupCandidateError) console.error(cleanupCandidateError);
    }

    const { error: cleanupAuthError } = await admin.auth.admin.deleteUser(userId, false);
    if (cleanupAuthError) console.error("Nettoyage Auth candidat :", cleanupAuthError);

    if (personneId) {
      const { error: cleanupPersonError } = await admin
        .from("personnes")
        .delete()
        .eq("id", personneId);
      if (cleanupPersonError) console.error(cleanupPersonError);
    }

    redirect(`${baseUrl}?erreur=creation`);
  }

  revalidatePath("/gerant/candidats");
  redirect("/gerant/candidats?created=1");
}
