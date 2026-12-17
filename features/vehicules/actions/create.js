"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireGerantVehicules } from "@/features/vehicules/server";
import { VEHICULE_STATUSES, VEHICLE_YEAR_MIN } from "@/features/vehicules/constants";

function normalizeImmatriculation(value) {
  return String(value || "").toUpperCase().trim().replace(/[\s]+/g, "");
}

export async function creerVehicule(formData) {
  const { admin } = await requireGerantVehicules();

  const immatriculation = normalizeImmatriculation(formData.get("immatriculation"));
  const marque = String(formData.get("marque") || "").trim();
  const modele = String(formData.get("modele") || "").trim();
  const annee = Number(formData.get("annee"));
  const statut = String(formData.get("statut") || "disponible");
  const baseUrl = "/gerant/vehicules/nouveau";
  const currentYear = new Date().getFullYear();

  if (!immatriculation || !marque || !modele || !formData.get("annee")) {
    redirect(`${baseUrl}?erreur=champs`);
  }

  if (!Number.isInteger(annee) || annee < VEHICLE_YEAR_MIN || annee > currentYear + 1) {
    redirect(`${baseUrl}?erreur=annee`);
  }

  if (!Object.hasOwn(VEHICULE_STATUSES, statut)) {
    redirect(`${baseUrl}?erreur=statut`);
  }

  const { error } = await admin.from("vehicules").insert({
    immatriculation,
    marque,
    modele,
    annee,
    statut,
  });

  if (error) {
    console.error("Création du véhicule :", error);
    if (error.code === "23505") redirect(`${baseUrl}?erreur=immatriculation`);
    redirect(`${baseUrl}?erreur=technique`);
  }

  revalidatePath("/gerant/vehicules");
  redirect("/gerant/vehicules?created=1");
}
