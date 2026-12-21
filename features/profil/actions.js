"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/features/auth/server";
import { isValidIsoDate } from "@/lib/utils/validation";

async function enregistrerProfil(formData, role) {
  const { profile, admin } = await requireRole(role);
  const nom = String(formData.get("nom") || "").trim();
  const prenom = String(formData.get("prenom") || "").trim();
  const dateNaissance = String(formData.get("date_naissance") || "");
  const telephone = String(formData.get("telephone") || "").trim();
  const adresse = String(formData.get("adresse") || "").trim();
  const chemin = `/${role}/profil`;

  if (!nom || !prenom || nom.length > 100 || prenom.length > 100) {
    redirect(`${chemin}?erreur=champs`);
  }
  if (!isValidIsoDate(dateNaissance) || telephone.length > 40 || adresse.length > 500) {
    redirect(`${chemin}?erreur=validation`);
  }
  if (!profile.personne_id) redirect(`${chemin}?erreur=profil`);

  const { error } = await admin
    .from("personnes")
    .update({
      nom,
      prenom,
      date_naissance: dateNaissance || null,
      telephone: telephone || null,
      adresse: adresse || null,
    })
    .eq("id", profile.personne_id);

  if (error) {
    console.error(`Mise à jour du profil ${role} :`, error);
    redirect(`${chemin}?erreur=enregistrement`);
  }

  revalidatePath(`/${role}`);
  revalidatePath(chemin);
  redirect(`${chemin}?updated=1`);
}

export async function modifierProfilGerant(formData) {
  return enregistrerProfil(formData, "gerant");
}

export async function modifierProfilCandidat(formData) {
  return enregistrerProfil(formData, "candidat");
}

export async function modifierProfilMoniteur(formData) {
  return enregistrerProfil(formData, "moniteur");
}
