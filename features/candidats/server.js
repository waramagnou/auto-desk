
import "server-only";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function requireGerant() {
  // Client lié à la session de l'utilisateur connecté
  const supabase = await createClient();

  // Vérifier son identité
  const { data, error } = await supabase.auth.getClaims();

  const userId = data?.claims?.sub;

  if (error || !userId) {
    redirect("/connexion");
  }

  // Vérifier son profil
  const { data: profil, error: profilError } = await supabase
    .from("profils")
    .select("role, actif")
    .eq("id", userId)
    .maybeSingle();

  if (profilError) {
    console.error(
      "Erreur lors de la vérification du profil :",
      profilError
    );

    redirect("/connexion");
  }

  // Seul un Gérant actif peut gérer les candidats
  if (
    !profil ||
    profil.role !== "gerant" ||
    profil.actif !== true
  ) {
    redirect("/connexion");
  }

  // Retourner le client administratif uniquement
  // après validation de l'autorisation.
  return {
    userId,
    admin: createAdminClient(),
  };
}
