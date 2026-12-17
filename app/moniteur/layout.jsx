import { requireRole } from "@/features/auth/server";
import DashboardShell from "@/components/layout/DashboardShell";
import { moniteurNavigation } from "@/components/layout/navigation";

export default async function MoniteurLayout({ children }) {
  const { profile, claims, admin } = await requireRole("moniteur");

  const { data: personne, error } = await admin
    .from("personnes")
    .select("nom, prenom")
    .eq("id", profile.personne_id)
    .maybeSingle();

  if (error) {
    console.error("Récupération du nom du moniteur :", error);
  }

  const userName = personne
    ? `${personne.prenom} ${personne.nom}`
    : "Moniteur";

  const userEmail = typeof claims?.email === "string" ? claims.email : null;

  return (
    <DashboardShell
      userEmail={userEmail}
      userName={userName}
      navigation={moniteurNavigation}
      spaceLabel="Espace Moniteur"
      homeHref="/moniteur"
    >
      {children}
    </DashboardShell>
  );
}
