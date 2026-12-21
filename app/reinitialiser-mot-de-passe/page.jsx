import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ResetPasswordForm from "@/features/auth/components/ResetPasswordForm";

export const metadata = { title: "Définir un nouveau mot de passe" };

export default async function ReinitialiserMotDePassePage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data?.user?.id) {
    redirect("/mot-de-passe-oublie?erreur=lien");
  }

  return <ResetPasswordForm />;
}
