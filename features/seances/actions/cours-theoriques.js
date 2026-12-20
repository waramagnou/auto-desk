"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireGerantSeances } from "@/features/seances/server";
import { requireRole } from "@/features/auth/server";
import { isUuid } from "@/lib/utils/validation";

function convertirDateHeure(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00+00:00`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 16) !== value) return null;
  return date.toISOString();
}

function renouvelerPages() {
  revalidatePath("/gerant/seances");
  revalidatePath("/gerant/cours-theoriques");
  revalidatePath("/moniteur");
  revalidatePath("/moniteur/planning");
  revalidatePath("/candidat");
  revalidatePath("/candidat/planning");
}

export async function creerCoursTheorique(formData) {
  const { admin, userId } = await requireGerantSeances();
  const titre = String(formData.get("titre") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const lieu = String(formData.get("lieu") || "").trim();
  const moniteurId = String(formData.get("moniteurId") || "");
  const dateHeureDebut = convertirDateHeure(String(formData.get("dateHeureDebut") || ""));
  const dureePrevueMinutes = Number(formData.get("dureePrevueMinutes"));
  const candidatIds = [...new Set(formData.getAll("candidatIds").map((value) => String(value || "")).filter(isUuid))];
  const base = "/gerant/cours-theoriques/nouveau";

  if (!titre || titre.length > 160 || description.length > 4000 || lieu.length > 180 ||
      !isUuid(moniteurId) || !dateHeureDebut || dateHeureDebut <= new Date().toISOString() ||
      !Number.isInteger(dureePrevueMinutes) || dureePrevueMinutes < 15 || dureePrevueMinutes > 480 ||
      candidatIds.length === 0) {
    redirect(`${base}?erreur=champs`);
  }

  const [moniteurResult, candidatsResult] = await Promise.all([
    admin.from("moniteurs").select("id, personne_id").eq("id", moniteurId).maybeSingle(),
    admin.from("candidats").select("id, personne_id, statut").in("id", candidatIds).eq("statut", "actif"),
  ]);

  if (moniteurResult.error || !moniteurResult.data) redirect(`${base}?erreur=moniteur`);
  if (candidatsResult.error || candidatsResult.data?.length !== candidatIds.length) redirect(`${base}?erreur=candidats`);

  const personneIds = [moniteurResult.data.personne_id, ...candidatsResult.data.map((item) => item.personne_id)];
  const [profilMoniteurResult, profilsCandidatsResult] = await Promise.all([
    admin.from("profils").select("id").eq("personne_id", moniteurResult.data.personne_id).eq("role", "moniteur").eq("actif", true).maybeSingle(),
    admin.from("profils").select("personne_id").in("personne_id", personneIds).eq("role", "candidat").eq("actif", true),
  ]);

  if (profilMoniteurResult.error || !profilMoniteurResult.data) redirect(`${base}?erreur=moniteur`);
  const profilsCandidats = new Set((profilsCandidatsResult.data || []).map((item) => item.personne_id));
  if (profilsCandidatsResult.error || candidatsResult.data.some((item) => !profilsCandidats.has(item.personne_id))) {
    redirect(`${base}?erreur=candidats`);
  }

  const { data: cours, error: coursError } = await admin.from("cours_theoriques").insert({
    titre,
    description: description || null,
    lieu: lieu || null,
    moniteur_id: moniteurId,
    date_heure_debut: dateHeureDebut,
    duree_prevue_minutes: dureePrevueMinutes,
    statut: "planifiee",
    cree_par: userId,
  }).select("id").single();

  if (coursError || !cours) {
    console.error("Création du cours théorique :", coursError);
    redirect(`${base}?erreur=technique`);
  }

  const participants = candidatIds.map((candidatId) => ({ cours_id: cours.id, candidat_id: candidatId }));
  const { error: participantsError } = await admin.from("cours_theoriques_participants").insert(participants);
  if (participantsError) {
    console.error("Inscription des candidats au cours théorique :", participantsError);
    const { error: cleanupError } = await admin.from("cours_theoriques").delete().eq("id", cours.id);
    if (cleanupError) console.error("Nettoyage du cours incomplet :", cleanupError);
    redirect(`${base}?erreur=participants`);
  }

  renouvelerPages();
  redirect("/gerant/cours-theoriques?created=1");
}

export async function mettreAJourCoursTheorique(formData) {
  const { admin } = await requireGerantSeances();
  const coursId = String(formData.get("coursId") || "");
  const statut = String(formData.get("statut") || "");
  const observations = String(formData.get("observations") || "").trim();
  const allowed = new Set(["planifiee", "en_cours", "terminee", "annulee"]);
  if (!isUuid(coursId) || !allowed.has(statut)) redirect("/gerant/cours-theoriques?erreur=statut");

  const { data: cours, error: coursError } = await admin.from("cours_theoriques")
    .select("id, statut").eq("id", coursId).maybeSingle();
  if (coursError || !cours || ["terminee", "annulee"].includes(cours.statut)) {
    redirect("/gerant/cours-theoriques?erreur=statut");
  }

  const { error } = await admin.from("cours_theoriques").update({
    statut,
    observations: observations || null,
    updated_at: new Date().toISOString(),
  }).eq("id", coursId);
  if (error) {
    console.error("Mise à jour du cours théorique :", error);
    redirect("/gerant/cours-theoriques?erreur=technique");
  }

  renouvelerPages();
  redirect("/gerant/cours-theoriques?updated=1");
}

export async function mettreAJourCoursTheoriqueMoniteur(formData) {
  const { profile, admin } = await requireRole("moniteur");
  const coursId = String(formData.get("coursId") || "");
  const statut = String(formData.get("statut") || "");
  const observations = String(formData.get("observations") || "").trim();
  if (!isUuid(coursId) || !["en_cours", "terminee", "annulee"].includes(statut)) {
    redirect("/moniteur/planning?erreur=cours");
  }

  const { data: moniteur, error: moniteurError } = await admin.from("moniteurs")
    .select("id").eq("personne_id", profile.personne_id).maybeSingle();
  if (moniteurError || !moniteur) redirect("/moniteur/planning?erreur=cours");

  const { data: cours, error: coursError } = await admin.from("cours_theoriques")
    .select("id, statut, date_heure_debut").eq("id", coursId).eq("moniteur_id", moniteur.id).maybeSingle();
  if (coursError || !cours || ["terminee", "annulee"].includes(cours.statut)) {
    redirect("/moniteur/planning?erreur=cours");
  }
  if (new Date(cours.date_heure_debut).getTime() > Date.now() && statut !== "annulee") {
    redirect("/moniteur/planning?erreur=trop_tot");
  }

  const { error } = await admin.from("cours_theoriques").update({
    statut,
    observations: observations || null,
    updated_at: new Date().toISOString(),
  }).eq("id", coursId).eq("moniteur_id", moniteur.id);
  if (error) {
    console.error("Confirmation du cours par le moniteur :", error);
    redirect("/moniteur/planning?erreur=cours");
  }

  renouvelerPages();
  redirect("/moniteur/planning?coursMisAJour=1");
}
