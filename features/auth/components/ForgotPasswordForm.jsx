"use client";

import { useState } from "react";
import { Mail, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordForm({ linkError = false }) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState(
    linkError ? "Le lien de réinitialisation est invalide ou a expiré. Demandez un nouveau lien ci-dessous." : ""
  );
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setErrorMessage("");
    setLoading(true);

    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/recovery`;
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo,
      });

      if (error) {
        console.error("Demande de réinitialisation du mot de passe :", {
          code: error.code,
          status: error.status,
          message: error.message,
        });
        setErrorMessage(
          "La demande n'a pas pu être envoyée. Vérifiez l'adresse e-mail et réessayez dans quelques instants."
        );
        return;
      }

      // Supabase ne révèle volontairement pas si l'adresse correspond à un compte.
      setSent(true);
      setMessage(
        "Si un compte AutoDesk est associé à cette adresse, un e-mail de réinitialisation vient d'être envoyé. Consultez votre boîte de réception et vos courriers indésirables."
      );
    } catch (error) {
      console.error("Erreur inattendue lors de la demande de réinitialisation :", error);
      setErrorMessage("Une erreur inattendue est survenue. Veuillez réessayer.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8 space-y-5">
      <label className="block">
        <span className="text-sm font-semibold text-[#101B35]">Adresse e-mail</span>
        <span className="relative mt-2 block">
          <Mail size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="exemple@email.com"
            className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm text-[#101B35] outline-none transition placeholder:text-slate-400 focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100"
          />
        </span>
      </label>

      {message && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-800">
          {message}
        </p>
      )}
      {errorMessage && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-700">
          {errorMessage}
        </p>
      )}

      <button
        type="submit"
        disabled={loading || sent}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Send size={17} />
        {loading ? "Envoi en cours..." : sent ? "Demande envoyée" : "Envoyer le lien de réinitialisation"}
      </button>
    </form>
  );
}
