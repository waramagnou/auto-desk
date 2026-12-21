import { requireRole } from "@/features/auth/server";
import { FileCheck2 } from "lucide-react";
import ProfilePage from "@/features/profil/components/ProfilePage";
import { modifierProfilCandidat } from "@/features/profil/actions";

export const metadata = { title: "Paramètres du profil" };

export default async function ParametresProfilPage({ searchParams }) {
  const { profile, claims, admin } = await requireRole("candidat");
  const { data: person, error } = await admin.from("personnes").select("nom, prenom, date_naissance, telephone, email, adresse").eq("id", profile.personne_id).maybeSingle();
  if (error || !person) {
    console.error("Chargement du profil candidat :", error);
    throw new Error("Impossible de charger les informations du profil.");
  }
  const { data: dossier, error: dossierError } = await admin.from("candidats").select("numero_dossier, categorie_permis, statut_dossier").eq("personne_id", profile.personne_id).maybeSingle();
  if (dossierError) console.error("Chargement des informations du dossier candidat :", dossierError);
  const extra = dossier ? (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><FileCheck2 size={20} /></span><div><h2 className="font-bold text-[#101B35]">Informations du dossier</h2><p className="mt-1 text-xs text-slate-500">Données d'inscription consultables.</p></div></div>
      <dl className="mt-4 space-y-3 text-sm"><div><dt className="text-xs text-slate-400">Numéro de dossier</dt><dd className="mt-1 font-semibold text-[#101B35]">{dossier.numero_dossier || "—"}</dd></div><div><dt className="text-xs text-slate-400">Catégorie de permis</dt><dd className="mt-1 font-semibold text-[#101B35]">{dossier.categorie_permis || "Non renseignée"}</dd></div><div><dt className="text-xs text-slate-400">Statut des pièces</dt><dd className="mt-1 font-semibold text-[#101B35]">{dossier.statut_dossier === "complet" ? "Dossier complet" : "Dossier incomplet"}</dd></div></dl>
    </section>
  ) : null;
  const params = await searchParams;
  return (
    <ProfilePage
      roleLabel="Espace Candidat"
      returnHref="/candidat"
      person={person}
      email={typeof claims?.email === "string" ? claims.email : person.email}
      updateAction={modifierProfilCandidat}
      searchParams={params}
      extra={extra}
    />
  );
}
