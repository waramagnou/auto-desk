"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireGerantSeances } from "@/features/seances/server";
import { isUuid } from "@/lib/utils/validation";
import { SEANCE_DUREE_MAX, SEANCE_DUREE_MIN, SEANCE_STATUSES } from "@/features/seances/constants";

function convertirDateHeure(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00+00:00`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 16) !== value) return null;
  return date.toISOString();
}

export async function modifierSeance(formData) {
  const { admin } = await requireGerantSeances();
  const seanceId = String(formData.get("seanceId") || "");
  if (!isUuid(seanceId)) redirect("/gerant/seances");

  const baseUrl = `/gerant/seances/${seanceId}/modifier`;
  const candidatId = String(formData.get("candidatId") || "");
  const moniteurId = String(formData.get("moniteurId") || "");
  const vehiculeId = String(formData.get("vehiculeId") || "");
  const dateHeureDebut = convertirDateHeure(String(formData.get("dateHeureDebut") || ""));
  const dureePrevueMinutes = Number(formData.get("dureePrevueMinutes"));
  const observations = String(formData.get("observations") || "").trim();

  if (!isUuid(candidatId) || !isUuid(moniteurId) || !isUuid(vehiculeId)) redirect(`${baseUrl}?erreur=champs`);
  if (!dateHeureDebut) redirect(`${baseUrl}?erreur=date`);
  if (!Number.isInteger(dureePrevueMinutes) || dureePrevueMinutes < SEANCE_DUREE_MIN || dureePrevueMinutes > SEANCE_DUREE_MAX) redirect(`${baseUrl}?erreur=duree`);

  const { data: seance, error: seanceError } = await admin
    .from("seances_conduite")
    .select("id, statut")
    .eq("id", seanceId)
    .maybeSingle();

  if (seanceError || !seance) redirect("/gerant/seances");
  if (seance.statut !== "planifiee") redirect(`/gerant/seances/${seanceId}?erreur=etat`);

  const [candidatResult, moniteurResult, vehiculeResult] = await Promise.all([
    admin.from("candidats").select("id").eq("id", candidatId).in("statut", ["actif", "en_attente"]).maybeSingle(),
    admin.from("moniteurs").select("id, personne_id").eq("id", moniteurId).maybeSingle(),
    admin.from("vehicules").select("id").eq("id", vehiculeId).eq("statut", "disponible").maybeSingle(),
  ]);

  if (candidatResult.error || !candidatResult.data) redirect(`${baseUrl}?erreur=candidat`);
  if (moniteurResult.error || !moniteurResult.data) redirect(`${baseUrl}?erreur=moniteur`);
  const profilMoniteurResult = await admin
    .from("profils")
    .select("id")
    .eq("personne_id", moniteurResult.data.personne_id)
    .eq("role", "moniteur")
    .eq("actif", true)
    .maybeSingle();
  if (profilMoniteurResult.error || !profilMoniteurResult.data) redirect(`${baseUrl}?erreur=moniteur`);
  if (vehiculeResult.error || !vehiculeResult.data) redirect(`${baseUrl}?erreur=vehicule`);

  const { error } = await admin.from("seances_conduite").update({
    candidat_id: candidatId,
    moniteur_id: moniteurId,
    vehicule_id: vehiculeId,
    date_heure_debut: dateHeureDebut,
    duree_prevue_minutes: dureePrevueMinutes,
    observations: observations || null,
    updated_at: new Date().toISOString(),
  }).eq("id", seanceId);

  if (error) {
    console.error("Modification de séance :", error);
    if (error.code === "23P01") redirect(`${baseUrl}?erreur=conflit`);
    redirect(`${baseUrl}?erreur=modification`);
  }

  revalidatePath("/gerant/seances");
  revalidatePath(`/gerant/seances/${seanceId}`);
  revalidatePath("/moniteur/planning");
  revalidatePath("/moniteur");
  redirect(`/gerant/seances/${seanceId}?updated=1`);
}

export async function mettreAJourSuiviSeance(formData) {
  const { admin } = await requireGerantSeances();
  const seanceId = String(formData.get("seanceId") || "");
  if (!isUuid(seanceId)) redirect("/gerant/seances");

  const statut = String(formData.get("statut") || "");
  const dureeReelleBrute = String(formData.get("dureeReelleMinutes") || "").trim();
  const dureeReelleMinutes = dureeReelleBrute === "" ? null : Number(dureeReelleBrute);
  const observations = String(formData.get("observations") || "").trim();
  const detailUrl = `/gerant/seances/${seanceId}`;

  if (!Object.hasOwn(SEANCE_STATUSES, statut)) redirect(`${detailUrl}?erreur=suivi`);
  if (statut === "terminee" && (!Number.isInteger(dureeReelleMinutes) || dureeReelleMinutes <= 0 || dureeReelleMinutes > 1440)) {
    redirect(`${detailUrl}?erreur=suivi`);
  }

  const { data: seance, error: seanceError } = await admin
    .from("seances_conduite")
    .select("id, statut")
    .eq("id", seanceId)
    .maybeSingle();

  if (seanceError || !seance) redirect("/gerant/seances");
  if (["annulee", "absence"].includes(seance.statut) || seance.statut === "terminee") {
    redirect(`${detailUrl}?erreur=etat`);
  }

  const { error } = await admin.from("seances_conduite").update({
    statut,
    duree_reelle_minutes: statut === "terminee" ? dureeReelleMinutes : null,
    observations: observations || null,
    updated_at: new Date().toISOString(),
  }).eq("id", seanceId);

  if (error) {
    console.error("Mise à jour du suivi de séance :", error);
    redirect(`${detailUrl}?erreur=suivi`);
  }

  revalidatePath("/gerant/seances");
  revalidatePath(detailUrl);
  revalidatePath("/moniteur/planning");
  revalidatePath("/moniteur");
  redirect(`${detailUrl}?tracked=1`);
}

export async function annulerSeance(formData) {
  const { admin } = await requireGerantSeances();
  const seanceId = String(formData.get("seanceId") || "");
  if (!isUuid(seanceId)) redirect("/gerant/seances");
  const detailUrl = `/gerant/seances/${seanceId}`;

  const { data: seance, error: seanceError } = await admin
    .from("seances_conduite")
    .select("id, statut")
    .eq("id", seanceId)
    .maybeSingle();

  if (seanceError || !seance) redirect("/gerant/seances");
  if (["terminee", "annulee", "absence"].includes(seance.statut)) redirect(`${detailUrl}?erreur=etat`);

  const { error } = await admin
    .from("seances_conduite")
    .update({ statut: "annulee", duree_reelle_minutes: null, updated_at: new Date().toISOString() })
    .eq("id", seanceId);

  if (error) {
    console.error("Annulation de séance :", error);
    redirect(`${detailUrl}?erreur=annulation`);
  }

  revalidatePath("/gerant/seances");
  revalidatePath(detailUrl);
  revalidatePath("/moniteur/planning");
  revalidatePath("/moniteur");
  redirect(`${detailUrl}?cancelled=1`);
}
