import { requireRole } from "@/features/auth/server";
import DashboardShell from "@/components/layout/DashboardShell";
import { candidatNavigation } from "@/components/layout/navigation";

export default async function CandidatLayout({ children }) {
  const { profile, claims, admin } = await requireRole("candidat");
  const { data: personne, error } = await admin
    .from("personnes")
    .select("nom, prenom")
    .eq("id", profile.personne_id)
    .maybeSingle();

  if (error) console.error("Récupération du nom du candidat :", error);
  const userName = personne ? `${personne.prenom} ${personne.nom}` : "Candidat";
  const userEmail = typeof claims?.email === "string" ? claims.email : null;

  return (
    <DashboardShell
      userEmail={userEmail}
      userName={userName}
      navigation={candidatNavigation}
      spaceLabel="Espace Candidat"
      homeHref="/candidat"
    >
      {children}
    </DashboardShell>
  );
}
