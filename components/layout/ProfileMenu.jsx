"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp, LogOut, Settings2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function ProfileMenu({ userName, userEmail, profileHref, collapsed = false }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const menuRef = useRef(null);
  const router = useRouter();
  const name = userName || "Utilisateur";
  const initial = name.trim().charAt(0).toUpperCase() || "U";

  useEffect(() => {
    function closeOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) setOpen(false);
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  async function handleLogout() {
    setLoading(true);
    setErrorMessage("");
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      router.replace("/connexion");
      router.refresh();
    } catch (error) {
      console.error("Déconnexion impossible :", error);
      setErrorMessage("Déconnexion impossible. Réessaie.");
      setLoading(false);
    }
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => { setOpen((value) => !value); setErrorMessage(""); }}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Ouvrir les options du profil"
        title={collapsed ? `${name} — Profil` : undefined}
        className={`flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 text-left transition hover:border-blue-200 hover:bg-blue-50/50 ${collapsed ? "justify-center" : ""}`}
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1D4ED8] text-sm font-bold text-white shadow-sm">{initial}</span>
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-[#101B35]">{name}</span>
              <span className="mt-0.5 block truncate text-[11px] text-slate-500">{userEmail || "Compte utilisateur"}</span>
            </span>
            {open ? <ChevronDown size={17} className="shrink-0 text-slate-400" /> : <ChevronUp size={17} className="shrink-0 text-slate-400" />}
          </>
        )}
      </button>

      {open && (
        <div role="menu" className={`absolute bottom-[calc(100%+10px)] z-[70] w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-xl ${collapsed ? "left-0" : "left-0 right-0 w-full min-w-[240px]"}`}>
          <div className="border-b border-slate-100 px-3 py-3">
            <p className="truncate text-sm font-semibold text-[#101B35]">{name}</p>
            <p className="mt-1 truncate text-xs text-slate-500">{userEmail || "Compte utilisateur"}</p>
          </div>
          <Link href={profileHref} role="menuitem" onClick={() => setOpen(false)} className="mt-2 flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:text-blue-700">
            <Settings2 size={18} /> Paramètres du profil
          </Link>
          <button type="button" role="menuitem" onClick={handleLogout} disabled={loading} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-60">
            <LogOut size={18} /> {loading ? "Déconnexion…" : "Déconnexion"}
          </button>
          {errorMessage && <p role="alert" className="px-3 pb-2 text-xs text-red-600">{errorMessage}</p>}
        </div>
      )}
    </div>
  );
}
