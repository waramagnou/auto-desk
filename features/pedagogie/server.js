import "server-only";

import { redirect } from "next/navigation";
import { requireRole } from "@/features/auth/server";

export async function requireGerantPedagogie() {
  return requireRole("gerant");
}

export async function requireCandidatPedagogie() {
  const contexte = await requireRole("candidat");
  const { data: candidat, error } = await contexte.admin
    .from("candidats")
    .select("id, personne_id, numero_dossier, statut, cout_total_formation")
    .eq("personne_id", contexte.profile.personne_id)
    .maybeSingle();

  if (error) {
    console.error("Chargement du dossier candidat pour les examens :", error);
    throw new Error("Impossible de charger le dossier du candidat.");
  }

  if (!candidat || candidat.statut === "suspendu" || candidat.statut === "abandonne") {
    redirect("/connexion");
  }

  return { ...contexte, candidat };
}

/**
 * Lit une table par pages afin de ne pas dépendre de la limite de lignes
 * configurée dans l'API Supabase/PostgREST.
 */
export async function chargerToutesLesLignes(creerRequete, taillePage = 500) {
  const lignes = [];
  for (let debut = 0; ; debut += taillePage) {
    const { data, error } = await creerRequete().range(debut, debut + taillePage - 1);
    if (error) throw error;
    const page = data || [];
    lignes.push(...page);
    if (page.length < taillePage) break;
  }
  return lignes;
}

/**
 * Récupère les enregistrements rattachés à une banque de questions volumineuse.
 * Le découpage des identifiants évite les requêtes IN excessivement longues.
 */
export async function chargerLignesParQuestion(
  admin,
  table,
  colonnes,
  questionIds,
  ordres = []
) {
  const lignes = [];
  const tailleLot = 150;

  for (let debut = 0; debut < questionIds.length; debut += tailleLot) {
    const ids = questionIds.slice(debut, debut + tailleLot);
    const page = await chargerToutesLesLignes(() => {
      let requete = admin.from(table).select(colonnes).in("question_id", ids);
      for (const [colonne, croissant] of ordres) {
        requete = requete.order(colonne, { ascending: croissant });
      }
      return requete;
    });
    lignes.push(...page);
  }

  return lignes;
}

