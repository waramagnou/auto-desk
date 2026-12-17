"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireGerant } from "@/features/moniteurs/server";
import { isValidEmail, isValidIsoDate, isUuid } from "@/lib/utils/validation";

export async function modifierMoniteur(formData) {
  const { admin } = await requireGerant();

  const moniteurId = String(formData.get("moniteurId") || "");
  if (!isUuid(moniteurId)) redirect("/gerant/moniteurs");

  const formUrl = `/gerant/moniteurs/${moniteurId}/modifier`;
  const nom = String(formData.get("nom") || "").trim();
  const prenom = String(formData.get("prenom") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const telephone = String(formData.get("telephone") || "").trim();
  const adresse = String(formData.get("adresse") || "").trim();
  const dateNaissance = String(formData.get("date_naissance") || "");
  const dateEmbauche = String(formData.get("date_embauche") || "");
  const specialite = String(formData.get("specialite") || "").trim();

  if (!nom || !prenom || !email) redirect(`${formUrl}?erreur=champs`);
  if (!isValidEmail(email)) redirect(`${formUrl}?erreur=email`);
  if (!isValidIsoDate(dateNaissance) || !isValidIsoDate(dateEmbauche)) {
    redirect(`${formUrl}?erreur=date`);
  }

  const { data: moniteur, error: moniteurError } = await admin
    .from("moniteurs")
    .select("id, personne_id")
    .eq("id", moniteurId)
    .maybeSingle();

  if (moniteurError || !moniteur) {
    console.error("Moniteur introuvable :", moniteurError);
    redirect("/gerant/moniteurs");
  }

  const { data: existingPerson, error: personError } = await admin
    .from("personnes")
    .select("id, nom, prenom, email, telephone, adresse, date_naissance")
    .eq("id", moniteur.personne_id)
    .single();

  if (personError || !existingPerson) {
    console.error(personError);
    redirect(`${formUrl}?erreur=technique`);
  }

  const { data: duplicate, error: duplicateError } = await admin
    .from("personnes")
    .select("id")
    .ilike("email", email)
    .neq("id", moniteur.personne_id)
    .limit(1)
    .maybeSingle();

  if (duplicateError) {
    console.error(duplicateError);
    redirect(`${formUrl}?erreur=technique`);
  }
  if (duplicate) redirect(`${formUrl}?erreur=email`);

  const { data: profile, error: profileError } = await admin
    .from("profils")
    .select("id")
    .eq("personne_id", moniteur.personne_id)
    .eq("role", "moniteur")
    .maybeSingle();

  if (profileError) {
    console.error(profileError);
    redirect(`${formUrl}?erreur=technique`);
  }

  let previousAuthEmail = null;
  let authEmailChanged = false;

  if (profile) {
    const { data: authData, error: authLookupError } =
      await admin.auth.admin.getUserById(profile.id);

    if (authLookupError || !authData.user) {
      console.error(authLookupError);
      redirect(`${formUrl}?erreur=compte`);
    }

    previousAuthEmail = authData.user.email;

    if (previousAuthEmail?.toLowerCase() !== email) {
      const { error: authUpdateError } =
        await admin.auth.admin.updateUserById(profile.id, {
          email,
          email_confirm: true,
        });

      if (authUpdateError) {
        console.error("Modification e-mail Auth moniteur :", authUpdateError);
        redirect(`${formUrl}?erreur=email_auth`);
      }

      authEmailChanged = true;
    }
  }

  const { error: updatePersonError } = await admin
    .from("personnes")
    .update({
      nom,
      prenom,
      email,
      telephone: telephone || null,
      adresse: adresse || null,
      date_naissance: dateNaissance || null,
    })
    .eq("id", moniteur.personne_id);

  if (updatePersonError) {
    console.error(updatePersonError);
    if (authEmailChanged) {
      await admin.auth.admin.updateUserById(profile.id, {
        email: previousAuthEmail,
        email_confirm: true,
      });
    }
    redirect(`${formUrl}?erreur=modification`);
  }

  const { error: updateMoniteurError } = await admin
    .from("moniteurs")
    .update({
      date_embauche: dateEmbauche || null,
      specialite: specialite || null,
    })
    .eq("id", moniteurId);

  if (updateMoniteurError) {
    console.error(updateMoniteurError);

    await admin
      .from("personnes")
      .update(existingPerson)
      .eq("id", moniteur.personne_id);

    if (authEmailChanged) {
      await admin.auth.admin.updateUserById(profile.id, {
        email: previousAuthEmail,
        email_confirm: true,
      });
    }

    redirect(`${formUrl}?erreur=modification`);
  }

  revalidatePath("/gerant/moniteurs");
  revalidatePath(`/gerant/moniteurs/${moniteurId}`);
  redirect(`/gerant/moniteurs/${moniteurId}?updated=1`);
}
