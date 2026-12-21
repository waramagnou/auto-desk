import { requireRole } from "@/features/auth/server";
import { UserRound } from "lucide-react";
import ProfilePage from "@/features/profil/components/ProfilePage";
import { modifierProfilMoniteur } from "@/features/profil/actions";

export const metadata = { title: "Paramètres du profil" };

export default async function ParametresProfilPage({ searchParams }) {
  const { profile, claims, admin } = await requireRole("moniteur");
  const { data: person, error } = await admin.from("personnes").select("nom, prenom, date_naissance, telephone, email, adresse").eq("id", profile.personne_id).maybeSingle();
  if (error || !person) {
    console.error("Chargement du profil moniteur :", error);
    throw new Error("Impossible de charger les informations du profil.");
  }
  const { data: dossier, error: dossierError } = await admin.from("moniteurs").select("numero_matricule, specialite, date_embauche").eq("personne_id", profile.personne_id).maybeSingle();
  if (dossierError) console.error("Chargement des informations du dossier moniteur :", dossierError);
  const extra = dossier ? (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><UserRound size={20} /></span><div><h2 className="font-bold text-[#101B35]">Informations professionnelles</h2><p className="mt-1 text-xs text-slate-500">Références de ton dossier moniteur.</p></div></div>
      <dl className="mt-4 space-y-3 text-sm"><div><dt className="text-xs text-slate-400">Matricule</dt><dd className="mt-1 font-semibold text-[#101B35]">{dossier.numero_matricule || "—"}</dd></div><div><dt className="text-xs text-slate-400">Spécialité</dt><dd className="mt-1 font-semibold text-[#101B35]">{dossier.specialite || "Non renseignée"}</dd></div><div><dt className="text-xs text-slate-400">Date d'embauche</dt><dd className="mt-1 font-semibold text-[#101B35]">{dossier.date_embauche || "—"}</dd></div></dl>
    </section>
  ) : null;
  const params = await searchParams;
  return (
    <ProfilePage
      roleLabel="Espace Moniteur"
      returnHref="/moniteur"
      person={person}
      email={typeof claims?.email === "string" ? claims.email : person.email}
      updateAction={modifierProfilMoniteur}
      searchParams={params}
      extra={extra}
    />
  );
}
