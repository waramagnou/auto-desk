import { requireGerant } from "@/features/candidats/server";
import DashboardShell from "@/components/layout/DashboardShell";

export default async function GerantLayout({ children }) {
  const { profile, claims, admin } = await requireGerant();

  const { data: personne, error: personneError } = await admin
    .from("personnes")
    .select("nom, prenom")
    .eq("id", profile.personne_id)
    .maybeSingle();

  if (personneError) {
    console.error("Récupération du nom de l'administrateur :", personneError);
  }

  const userName = personne
    ? `${personne.prenom} ${personne.nom}`
    : "Administrateur";

  const userEmail =
    typeof claims?.email === "string" ? claims.email : null;

  return (
    <DashboardShell userEmail={userEmail} userName={userName}>
      {children}
    </DashboardShell>
  );
}
