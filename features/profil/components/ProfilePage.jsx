import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import PageHeading from "@/components/ui/PageHeading";
import ProfileSettingsForm from "./ProfileSettingsForm";
import ChangePasswordForm from "@/features/auth/components/ChangePasswordForm";

const errorMessages = {
  champs: "Le nom et le prénom sont obligatoires (100 caractères maximum).",
  validation: "Vérifie la date de naissance, le téléphone et l'adresse.",
  profil: "Aucun dossier personnel n'est associé à ce compte.",
  enregistrement: "La mise à jour du profil a échoué. Réessaie ou consulte les journaux du serveur.",
};

export default function ProfilePage({
  roleLabel,
  returnHref,
  person,
  email,
  updateAction,
  searchParams = {},
  extra = null,
}) {
  const error = typeof searchParams?.erreur === "string" ? errorMessages[searchParams.erreur] || null : null;
  const updated = searchParams?.updated === "1";

  return (
    <div className="mx-auto max-w-5xl space-y-7">
      <div>
        <Link href={returnHref} className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-blue-700"><ArrowLeft size={16} /> Retour au tableau de bord</Link>
        <PageHeading eyebrow="Compte personnel" title="Paramètres du profil" description="Consulte et mets à jour tes informations personnelles et la sécurité de ton compte." />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)]">
        <ProfileSettingsForm action={updateAction} person={person} email={email} roleLabel={roleLabel} updated={updated} error={error} />

        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><ShieldCheck size={20} /></span>
              <div><h2 className="font-bold text-[#101B35]">Compte AutoDesk</h2><p className="mt-1 text-xs text-slate-500">{roleLabel}</p></div>
            </div>
            <p className="mt-4 break-all text-sm font-medium text-[#101B35]">{email || "Adresse e-mail non disponible"}</p>
            <p className="mt-2 text-xs leading-5 text-slate-500">L'adresse e-mail sert à ouvrir ta session. Le changement de mot de passe est disponible ci-dessous.</p>
          </section>
          {extra}
        </div>
      </div>

      <section id="securite" className="scroll-mt-24 space-y-3">
        <div><h2 className="text-lg font-bold text-[#101B35]">Sécurité et mot de passe</h2><p className="mt-1 text-sm text-slate-500">Choisis un mot de passe personnel et confirme-le avant l'enregistrement.</p></div>
        <ChangePasswordForm returnHref={returnHref} />
      </section>
    </div>
  );
}
