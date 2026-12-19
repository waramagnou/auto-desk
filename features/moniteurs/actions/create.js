"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireGerant } from "@/features/moniteurs/server";
import { isValidEmail, isValidIsoDate } from "@/lib/utils/validation";

export async function creerMoniteur(formData) {
  const { admin } = await requireGerant();

  const nom = String(formData.get("nom") || "").trim();
  const prenom = String(formData.get("prenom") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const telephone = String(formData.get("telephone") || "").trim();
  const adresse = String(formData.get("adresse") || "").trim();
  const dateNaissance = String(formData.get("date_naissance") || "");
  const dateEmbauche = String(formData.get("date_embauche") || "");
  const specialite = String(formData.get("specialite") || "").trim();

  const formUrl = "/gerant/moniteurs/nouveau";

  if (!nom || !prenom || !email) {
    redirect(`${formUrl}?erreur=champs`);
  }

  if (!isValidEmail(email)) redirect(`${formUrl}?erreur=email`);
  if (!isValidIsoDate(dateNaissance) || !isValidIsoDate(dateEmbauche)) {
    redirect(`${formUrl}?erreur=date`);
  }

  const { data: existingPerson, error: existingPersonError } = await admin
    .from("personnes")
    .select("id")
    .ilike("email", email)
    .limit(1)
    .maybeSingle();

  if (existingPersonError) {
    console.error("Vérification de l'adresse du moniteur :", existingPersonError);
    redirect(`${formUrl}?erreur=technique`);
  }

  if (existingPerson) redirect(`${formUrl}?erreur=email`);

  const appUrl = (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
  const { data: invitation, error: invitationError } =
    await admin.auth.admin.inviteUserByEmail(email, {
      data: { nom, prenom, role: "moniteur" },
      redirectTo: `${appUrl}/auth/confirm`,
    });

  if (invitationError || !invitation?.user?.id) {
    console.error("Invitation du moniteur :", invitationError);
    redirect(`${formUrl}?erreur=invitation`);
  }

  const userId = invitation.user.id;
  let personneId = null;
  let moniteurId = null;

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

    const { data: moniteur, error: moniteurError } = await admin
      .from("moniteurs")
      .insert({
        personne_id: personneId,
        date_embauche: dateEmbauche || new Date().toISOString().slice(0, 10),
        specialite: specialite || null,
      })
      .select("id, numero_matricule")
      .single();

    if (moniteurError) throw moniteurError;
    moniteurId = moniteur.id;

    const { error: profileError } = await admin.from("profils").insert({
      id: userId,
      personne_id: personneId,
      role: "moniteur",
      actif: true,
    });

    if (profileError) throw profileError;
  } catch (error) {
    console.error("Création du dossier moniteur :", error);

    if (moniteurId) {
      const { error: cleanupMoniteurError } = await admin
        .from("moniteurs")
        .delete()
        .eq("id", moniteurId);
      if (cleanupMoniteurError) console.error(cleanupMoniteurError);
    }

    const { error: cleanupAuthError } =
      await admin.auth.admin.deleteUser(userId, false);
    if (cleanupAuthError) console.error("Nettoyage Auth moniteur :", cleanupAuthError);

    if (personneId) {
      const { error: cleanupPersonError } = await admin
        .from("personnes")
        .delete()
        .eq("id", personneId);
      if (cleanupPersonError) console.error(cleanupPersonError);
    }

    redirect(`${formUrl}?erreur=creation`);
  }

  revalidatePath("/gerant/moniteurs");
  redirect("/gerant/moniteurs?created=1");
}
