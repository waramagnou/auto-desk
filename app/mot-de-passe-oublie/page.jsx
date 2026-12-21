import Link from "next/link";
import { ArrowLeft, KeyRound } from "lucide-react";
import ForgotPasswordForm from "@/features/auth/components/ForgotPasswordForm";

export const metadata = { title: "Mot de passe oublié" };

export default async function MotDePasseOubliePage({ searchParams }) {
  const params = await searchParams;
  const linkError = params?.erreur === "lien" || params?.erreur === "type" || params?.erreur === "format" || params?.erreur === "session";
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F6F8FC] px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-[#1D4ED8]">
          <KeyRound size={26} />
        </div>
        <div className="mt-6 text-center">
          <h1 className="text-2xl font-bold text-[#101B35]">Mot de passe oublié ?</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Indiquez l'adresse e-mail associée à votre compte. Nous vous enverrons un lien sécurisé pour choisir un nouveau mot de passe.
          </p>
        </div>
        <ForgotPasswordForm linkError={linkError} />
        <Link href="/connexion" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#1D4ED8] hover:text-blue-800">
          <ArrowLeft size={16} /> Retour à la connexion
        </Link>
      </section>
    </main>
  );
}
