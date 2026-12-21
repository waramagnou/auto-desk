import { requireRole } from "@/features/auth/server";
import ProfilePage from "@/features/profil/components/ProfilePage";
import { modifierProfilGerant } from "@/features/profil/actions";

export const metadata = { title: "Paramètres du profil" };

export default async function ParametresProfilPage({ searchParams }) {
  const { profile, claims, admin } = await requireRole("gerant");
  const { data: person, error } = await admin.from("personnes").select("nom, prenom, date_naissance, telephone, email, adresse").eq("id", profile.personne_id).maybeSingle();
  if (error || !person) {
    console.error("Chargement du profil gerant :", error);
    throw new Error("Impossible de charger les informations du profil.");
  }
  const params = await searchParams;
  return (
    <ProfilePage
      roleLabel="Espace Administrateur"
      returnHref="/gerant"
      person={person}
      email={typeof claims?.email === "string" ? claims.email : person.email}
      updateAction={modifierProfilGerant}
      searchParams={params}
    />
  );
}
