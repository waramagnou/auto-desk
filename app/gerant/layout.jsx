
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import DashboardShell from "@/components/layout/DashboardShell";

export default async function GerantLayout({ children }) {
  // 1. Vérifier la session de l'utilisateur
  const supabase = await createClient();

  const { data, error: authError } = await supabase.auth.getClaims();

  const userId = data?.claims?.sub;

  if (authError || !userId) {
    redirect("/connexion");
  }

  // 2. Vérifier son profil avec le client de session
  const { data: profil, error: profilError } = await supabase
    .from("profils")
    .select("role, actif, personne_id")
    .eq("id", userId)
    .maybeSingle();

  if (profilError) {
    console.error("Erreur de vérification du profil :", profilError);
    redirect("/connexion");
  }

  // 3. Vérifier le rôle et le statut
  if (!profil || profil.role !== "gerant" || profil.actif !== true) {
    redirect("/connexion");
  }

  // 4. Récupérer les informations personnelles
  // uniquement après validation du rôle Gérant.
  const admin = createAdminClient();

  const { data: personne, error: personneError } = await admin
    .from("personnes")
    .select("nom, prenom")
    .eq("id", profil.personne_id)
    .maybeSingle();

  if (personneError) {
    console.error("Impossible de récupérer le nom du Gérant :", personneError);
  }

  const userName = personne
    ? `${personne.prenom} ${personne.nom}`
    : "Gérant";

  const userEmail =
    typeof data.claims.email === "string"
      ? data.claims.email
      : null;

  // 5. Afficher l'espace Gérant
  return (
    <DashboardShell
      userEmail={userEmail}
      userName={userName}
    >
      {children}
    </DashboardShell>
  );
}
