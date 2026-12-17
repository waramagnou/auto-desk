import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const destinations = {
  gerant: "/gerant",
  moniteur: "/moniteur",
  candidat: "/candidat",
};

export default async function HomePage() {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  if (error || !userId) {
    redirect("/connexion");
  }

  const { data: profil, error: profilError } = await supabase
    .from("profils")
    .select("role, actif")
    .eq("id", userId)
    .maybeSingle();

  if (profilError || !profil || profil.actif !== true) {
    redirect("/connexion");
  }

  redirect(destinations[profil.role] || "/connexion");
}
