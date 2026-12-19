"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function LogoutButton({ collapsed = false }) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");

  const handleLogout = async () => {
    setIsLoading(true);
    setMessage("");

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      router.replace("/connexion");
      router.refresh();
    } catch (error) {
      console.error("Erreur de déconnexion :", error);
      setMessage("Déconnexion impossible. Réessaie.");
      setIsLoading(false);
    }
  };

  return (
    <div>
      <button
        type="button"
        onClick={handleLogout}
        disabled={isLoading}
        title={collapsed ? "Déconnexion" : undefined}
        aria-label="Déconnexion"
        className={`flex w-full items-center gap-3 rounded-xl py-3 text-sm font-medium text-slate-600 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50 ${
          collapsed ? "justify-start px-4 lg:justify-center lg:px-2" : "px-4"
        }`}
      >
        <LogOut size={19} />
        <span className={collapsed ? "lg:sr-only" : ""}>
          {isLoading ? "Déconnexion..." : "Déconnexion"}
        </span>
      </button>
      {message && <p className="px-3 pt-2 text-xs text-red-600">{message}</p>}
    </div>
  );
}
