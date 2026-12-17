import "server-only";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Vérifie la session et le rôle métier depuis le serveur.
 * Le client administratif n'est retourné qu'après validation du profil.
 */
export async function requireRole(expectedRole) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  if (error || !userId) {
    redirect("/connexion");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profils")
    .select("id, personne_id, role, actif")
    .eq("id", userId)
    .maybeSingle();

  if (profileError) {
    console.error("Erreur de vérification du profil :", profileError);
    redirect("/connexion");
  }

  if (!profile || profile.actif !== true || profile.role !== expectedRole) {
    redirect("/connexion");
  }

  return {
    userId,
    profile,
    claims: data.claims,
    admin: createAdminClient(),
  };
}
