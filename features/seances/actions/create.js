"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireGerantSeances } from "@/features/seances/server";
import { isUuid } from "@/lib/utils/validation";
import { SEANCE_DUREE_MAX, SEANCE_DUREE_MIN } from "@/features/seances/constants";

function convertirDateHeure(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00+00:00`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 16) !== value) return null;
  return date.toISOString();
}

export async function creerSeance(formData) {
  const { admin, userId } = await requireGerantSeances();

  const candidatId = String(formData.get("candidatId") || "");
  const moniteurId = String(formData.get("moniteurId") || "");
  const vehiculeId = String(formData.get("vehiculeId") || "");
  const dateHeureDebutBrute = String(formData.get("dateHeureDebut") || "");
  const dateHeureDebut = convertirDateHeure(dateHeureDebutBrute);
  const dureePrevueMinutes = Number(formData.get("dureePrevueMinutes"));
  const observations = String(formData.get("observations") || "").trim();
  const baseUrl = "/gerant/seances/nouveau";

  if (!isUuid(candidatId) || !isUuid(moniteurId) || !isUuid(vehiculeId)) {
    redirect(`${baseUrl}?erreur=champs`);
  }
  if (!dateHeureDebut) redirect(`${baseUrl}?erreur=date`);
  if (!Number.isInteger(dureePrevueMinutes) || dureePrevueMinutes < SEANCE_DUREE_MIN || dureePrevueMinutes > SEANCE_DUREE_MAX) {
    redirect(`${baseUrl}?erreur=duree`);
  }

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

  const { error } = await admin.from("seances_conduite").insert({
    candidat_id: candidatId,
    moniteur_id: moniteurId,
    vehicule_id: vehiculeId,
    date_heure_debut: dateHeureDebut,
    duree_prevue_minutes: dureePrevueMinutes,
    statut: "planifiee",
    observations: observations || null,
    cree_par: userId,
  });

  if (error) {
    console.error("Création de séance :", error);
    if (error.code === "23P01") redirect(`${baseUrl}?erreur=conflit`);
    redirect(`${baseUrl}?erreur=technique`);
  }

  revalidatePath("/gerant/seances");
  revalidatePath("/moniteur/planning");
  revalidatePath("/moniteur");
  redirect("/gerant/seances?created=1");
}
