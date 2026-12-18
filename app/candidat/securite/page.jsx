import { LockKeyhole } from "lucide-react";
import { requireRole } from "@/features/auth/server";
import ChangePasswordForm from "@/features/auth/components/ChangePasswordForm";
import PageHeading from "@/components/ui/PageHeading";

export const metadata = { title: "Sécurité du compte" };

export default async function CandidatSecuritePage() {
  await requireRole("candidat");
  return (
    <div className="space-y-7">
      <PageHeading eyebrow="Compte personnel" title="Sécurité et mot de passe" description="Garde ton espace AutoDesk sécurisé en utilisant un mot de passe personnel et difficile à deviner." />
      <div className="flex max-w-xl items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm leading-6 text-blue-900"><LockKeyhole className="mt-0.5 shrink-0" size={19} /><p>Après avoir activé ton compte depuis l'invitation reçue par e-mail, tu peux modifier ton mot de passe à tout moment depuis cette page.</p></div>
      <ChangePasswordForm returnHref="/candidat" />
    </div>
  );
}
