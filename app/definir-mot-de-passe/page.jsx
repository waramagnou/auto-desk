"use client";

import { useState } from "react";
import { Eye, EyeOff, LockKeyhole, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function DefinirMotDePassePage() {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage("");

    if (password.length < 8) {
      setMessage("Le mot de passe doit contenir au moins 8 caractères.");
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
        console.error("Erreur de définition du mot de passe :", error);
        setMessage(
          "Impossible de définir votre mot de passe. Le lien d'invitation a peut-être expiré. Demandez à l'administrateur de vous renvoyer une invitation."
        );
        setLoading(false);
        return;
      }

      // Ne surtout pas appeler signOut() ici : l'utilisateur doit conserver
      // la session créée lors de la validation du lien d'invitation.
      window.location.replace("/auth/apres-activation");
    } catch (error) {
      console.error("Erreur après définition du mot de passe :", error);
      setMessage("Une erreur inattendue est survenue. Réessaie.");
      setLoading(false);
    }
  };

  const inputClass =
    "mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 pr-12 text-sm text-[#101B35] outline-none transition placeholder:text-slate-400 focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100";

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F6F8FC] px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-[#1D4ED8]">
          <LockKeyhole size={26} />
        </div>

        <div className="mt-6 text-center">
          <h1 className="text-2xl font-bold text-[#101B35]">Activer votre compte</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Choisissez votre mot de passe personnel pour accéder directement à votre espace AutoDesk.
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
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 flex items-center px-4 text-slate-400 transition hover:text-slate-700"
              >
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </span>
          </label>

          <label className="block">
            <span className="text-sm font-semibold text-[#101B35]">Confirmer le mot de passe</span>
            <span className="relative block">
              <input
                type={showConfirmation ? "text" : "password"}
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Répéter le mot de passe"
                className={inputClass}
              />
              <button
                type="button"
                onClick={() => setShowConfirmation((visible) => !visible)}
                aria-label={showConfirmation ? "Masquer la confirmation" : "Afficher la confirmation"}
                aria-pressed={showConfirmation}
                className="absolute inset-y-0 right-0 flex items-center px-4 text-slate-400 transition hover:text-slate-700"
              >
                {showConfirmation ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </span>
          </label>

          <div className="flex items-start gap-2 rounded-xl bg-blue-50 px-3 py-3 text-xs leading-5 text-blue-800">
            <ShieldCheck size={16} className="mt-0.5 shrink-0" />
            <p>Utilisez au moins 8 caractères. Après validation, vous serez connecté automatiquement et dirigé vers votre tableau de bord.</p>
          </div>

          {message && (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#1D4ED8] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Activation en cours..." : "Activer mon compte"}
          </button>
        </form>
      </section>
    </main>
  );
}
