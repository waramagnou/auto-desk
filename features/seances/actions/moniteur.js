"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/features/auth/server";
import { isUuid } from "@/lib/utils/validation";

export async function confirmerSeanceMoniteur(formData) {
  const { profile, admin } = await requireRole("moniteur");
  const seanceId = String(formData.get("seanceId") || "");
  const statut = String(formData.get("statut") || "");
  const dureeBrute = String(formData.get("dureeReelleMinutes") || "").trim();
  const dureeReelleMinutes = dureeBrute ? Number(dureeBrute) : null;
  const observations = String(formData.get("observations") || "").trim();

  if (!isUuid(seanceId) || !["en_cours", "terminee", "absence", "annulee"].includes(statut)) {
    redirect("/moniteur/planning?erreur=suivi");
  }
  if (statut === "terminee" && (!Number.isInteger(dureeReelleMinutes) || dureeReelleMinutes < 1 || dureeReelleMinutes > 1440)) {
    redirect("/moniteur/planning?erreur=duree");
  }

  const { data: moniteur, error: moniteurError } = await admin.from("moniteurs")
    .select("id").eq("personne_id", profile.personne_id).maybeSingle();
  if (moniteurError || !moniteur) redirect("/moniteur/planning?erreur=suivi");

  const { data: seance, error: seanceError } = await admin.from("seances_conduite")
    .select("id, statut, date_heure_debut")
    .eq("id", seanceId)
    .eq("moniteur_id", moniteur.id)
    .maybeSingle();

  if (seanceError || !seance || ["terminee", "annulee", "absence"].includes(seance.statut)) {
    redirect("/moniteur/planning?erreur=etat");
  }
  if (new Date(seance.date_heure_debut).getTime() > Date.now() && statut !== "annulee") {
    redirect("/moniteur/planning?erreur=trop_tot");
  }

  const { error } = await admin.from("seances_conduite").update({
    statut,
    duree_reelle_minutes: statut === "terminee" ? dureeReelleMinutes : null,
    observations: observations || null,
    updated_at: new Date().toISOString(),
  }).eq("id", seanceId).eq("moniteur_id", moniteur.id);

  if (error) {
    console.error("Confirmation de séance par le moniteur :", error);
    redirect("/moniteur/planning?erreur=suivi");
  }

  revalidatePath("/moniteur");
  revalidatePath("/moniteur/planning");
  revalidatePath("/gerant/seances");
  revalidatePath("/candidat/planning");
  revalidatePath("/candidat");
  redirect("/moniteur/planning?seanceMisAJour=1");
}
