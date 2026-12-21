"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Eye, EyeOff } from "lucide-react";

export default function ChangePasswordForm({ returnHref }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setSuccess(false);

    if (password.length < 8) {
      setMessage("Le nouveau mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (password !== confirmation) {
      setMessage("Les deux mots de passe ne correspondent pas.");
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (error) {
      console.error("Modification du mot de passe :", error);
      setMessage("Le mot de passe n'a pas pu être modifié. Vérifie ta connexion et réessaie.");
      return;
    }

    setPassword("");
    setConfirmation("");
    setSuccess(true);
    setMessage("Ton mot de passe a été mis à jour.");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <label className="block">
        <span className="text-sm font-semibold text-[#101B35]">Nouveau mot de passe</span>
        <span className="relative mt-2 block">
          <input type={showPassword ? "text" : "password"} required minLength={8} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="8 caractères minimum" className="w-full rounded-xl border border-slate-200 px-4 py-3 pr-12 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
          <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"} className="absolute inset-y-0 right-3 flex items-center text-slate-400 hover:text-slate-700">{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
        </span>
      </label>
      <label className="block">
        <span className="text-sm font-semibold text-[#101B35]">Confirmer le nouveau mot de passe</span>
        <span className="relative mt-2 block">
          <input type={showConfirmation ? "text" : "password"} required minLength={8} autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} placeholder="Répète le nouveau mot de passe" className="w-full rounded-xl border border-slate-200 px-4 py-3 pr-12 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
          <button type="button" onClick={() => setShowConfirmation((value) => !value)} aria-label={showConfirmation ? "Masquer la confirmation" : "Afficher la confirmation"} className="absolute inset-y-0 right-3 flex items-center text-slate-400 hover:text-slate-700">{showConfirmation ? <EyeOff size={18} /> : <Eye size={18} />}</button>
        </span>
      </label>
      {message && <p role={success ? "status" : "alert"} className={`rounded-xl px-4 py-3 text-sm ${success ? "border border-emerald-200 bg-emerald-50 text-emerald-800" : "border border-red-200 bg-red-50 text-red-700"}`}>{message}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={loading} className="rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">{loading ? "Mise à jour…" : "Mettre à jour le mot de passe"}</button>
        <a href={returnHref} className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50">Retour à mon espace</a>
      </div>
    </form>
  );
}
