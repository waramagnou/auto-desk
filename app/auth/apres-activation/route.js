import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const DESTINATIONS = {
  gerant: "/gerant",
  candidat: "/candidat",
  moniteur: "/moniteur",
};

/**
 * Après la définition du mot de passe, cette route vérifie la session et
 * retrouve le rôle métier depuis la table profils (jamais depuis un champ
 * modifiable du navigateur), puis ouvre le bon tableau de bord.
 */
export async function GET(request) {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError || !authData?.user?.id) {
    return NextResponse.redirect(
      new URL("/connexion?erreur=session_activation", request.url)
    );
  }

  const admin = createAdminClient();
  const { data: profil, error: profilError } = await admin
    .from("profils")
    .select("role, actif")
    .eq("id", authData.user.id)
    .maybeSingle();

  if (profilError) {
    console.error("Lecture du profil après activation :", profilError);
  }

  const destination = profil?.actif === true ? DESTINATIONS[profil.role] : null;

  if (!destination) {
    await supabase.auth.signOut();
    return NextResponse.redirect(
      new URL("/connexion?erreur=profil_activation", request.url)
    );
  }

  return NextResponse.redirect(new URL(destination, request.url));
}
