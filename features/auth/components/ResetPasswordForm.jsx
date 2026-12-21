"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Eye, EyeOff, KeyRound, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const inputClass = "mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 pr-12 text-sm text-[#101B35] outline-none transition placeholder:text-slate-400 focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100";

export default function ResetPasswordForm() {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [completed, setCompleted] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");

    if (password.length < 8) {
      setMessage("Le nouveau mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (password !== confirmation) {
      setMessage("Les deux mots de passe ne correspondent pas.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.updateUser({ password });

      if (error || !data?.user?.id) {
        console.error("Mise à jour du mot de passe après récupération :", {
          code: error?.code,
          status: error?.status,
          message: error?.message,
        });
        setMessage(
          "Le nouveau mot de passe n'a pas pu être enregistré. Le lien a peut-être expiré. Demandez un nouveau lien de réinitialisation."
        );
        return;
      }

      // Ferme uniquement la session locale après mise à jour : l'utilisateur
      // revient à la page de connexion et se reconnecte avec son nouveau mot de passe.
      const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
      if (signOutError) {
        console.warn("La session de récupération n'a pas pu être fermée localement :", signOutError.message);
      }
      setCompleted(true);
    } catch (error) {
      console.error("Erreur inattendue lors de la mise à jour du mot de passe :", error);
      setMessage("Une erreur inattendue est survenue. Veuillez réessayer.");
    } finally {
      setLoading(false);
    }
  }

  if (completed) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F6F8FC] px-4 py-10">
        <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm sm:p-9">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
            <CheckCircle2 size={28} />
          </div>
          <h1 className="mt-6 text-2xl font-bold text-[#101B35]">Mot de passe modifié</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Votre nouveau mot de passe a été enregistré. Vous pouvez maintenant vous connecter à AutoDesk.
          </p>
          <Link href="/connexion" className="mt-7 inline-flex w-full items-center justify-center rounded-xl bg-[#1D4ED8] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-blue-700">
            Retour à la connexion
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F6F8FC] px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-[#1D4ED8]">
          <KeyRound size={26} />
        </div>
        <div className="mt-6 text-center">
          <h1 className="text-2xl font-bold text-[#101B35]">Créer un nouveau mot de passe</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Choisissez un nouveau mot de passe pour retrouver l'accès à votre compte AutoDesk.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <label className="block">
            <span className="text-sm font-semibold text-[#101B35]">Nouveau mot de passe</span>
            <span className="relative block">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="8 caractères minimum"
                className={inputClass}
              />
              <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"} aria-pressed={showPassword} className="absolute inset-y-0 right-0 flex items-center px-4 text-slate-400 hover:text-slate-700">
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </span>
          </label>

          <label className="block">
            <span className="text-sm font-semibold text-[#101B35]">Confirmer le nouveau mot de passe</span>
            <span className="relative block">
              <input
                type={showConfirmation ? "text" : "password"}
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Répétez le mot de passe"
                className={inputClass}
              />
              <button type="button" onClick={() => setShowConfirmation((value) => !value)} aria-label={showConfirmation ? "Masquer la confirmation" : "Afficher la confirmation"} aria-pressed={showConfirmation} className="absolute inset-y-0 right-0 flex items-center px-4 text-slate-400 hover:text-slate-700">
                {showConfirmation ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </span>
          </label>

          <div className="flex items-start gap-2 rounded-xl bg-blue-50 px-3 py-3 text-xs leading-5 text-blue-800">
            <ShieldCheck size={16} className="mt-0.5 shrink-0" />
            <p>Après validation, votre nouveau mot de passe sera enregistré. Vous pourrez ensuite vous reconnecter normalement.</p>
          </div>

          {message && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-700">{message}</p>}

          <button type="submit" disabled={loading} className="w-full rounded-xl bg-[#1D4ED8] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">
            {loading ? "Enregistrement..." : "Enregistrer le nouveau mot de passe"}
          </button>
        </form>
      </section>
    </main>
  );
}
