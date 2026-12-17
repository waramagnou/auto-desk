"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireGerantVehicules } from "@/features/vehicules/server";
import { isUuid } from "@/lib/utils/validation";
import { VEHICULE_STATUSES, VEHICLE_YEAR_MIN } from "@/features/vehicules/constants";

function normalizeImmatriculation(value) {
  return String(value || "").toUpperCase().trim().replace(/[\s]+/g, "");
}

export async function modifierVehicule(formData) {
  const { admin } = await requireGerantVehicules();

  const vehiculeId = String(formData.get("vehiculeId") || "");
  if (!isUuid(vehiculeId)) redirect("/gerant/vehicules");

  const formUrl = `/gerant/vehicules/${vehiculeId}/modifier`;
  const immatriculation = normalizeImmatriculation(formData.get("immatriculation"));
  const marque = String(formData.get("marque") || "").trim();
  const modele = String(formData.get("modele") || "").trim();
  const annee = Number(formData.get("annee"));
  const statut = String(formData.get("statut") || "");
  const currentYear = new Date().getFullYear();

  if (!immatriculation || !marque || !modele || !formData.get("annee")) {
    redirect(`${formUrl}?erreur=champs`);
  }

  if (!Number.isInteger(annee) || annee < VEHICLE_YEAR_MIN || annee > currentYear + 1) {
    redirect(`${formUrl}?erreur=annee`);
  }

  if (!Object.hasOwn(VEHICULE_STATUSES, statut)) {
    redirect(`${formUrl}?erreur=statut`);
  }

  const { error } = await admin
    .from("vehicules")
    .update({ immatriculation, marque, modele, annee, statut })
    .eq("id", vehiculeId);

  if (error) {
    console.error("Modification du véhicule :", error);
    if (error.code === "23505") redirect(`${formUrl}?erreur=immatriculation`);
    redirect(`${formUrl}?erreur=modification`);
  }

  revalidatePath("/gerant/vehicules");
  revalidatePath(`/gerant/vehicules/${vehiculeId}`);
  redirect(`/gerant/vehicules/${vehiculeId}?updated=1`);
}
