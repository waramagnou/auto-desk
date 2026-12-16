
"use client";

import { Menu } from "lucide-react";

export default function Header({
  userEmail,
  userName,
  onOpenSidebar,
}) {
  const displayName = userName || "Gérant";

  const initial = displayName.charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
      {/* Partie gauche */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Ouvrir le menu"
          className="rounded-xl p-2 text-[#101B35] transition hover:bg-slate-100 lg:hidden"
        >
          <Menu size={22} />
        </button>

        <div>
          <p className="text-sm font-bold text-[#101B35]">
            Espace Gérant
          </p>
          <p className="mt-1 hidden text-xs text-slate-400 sm:block">
            Administration et gestion
          </p>
        </div>
      </div>

      {/* Partie droite : utilisateur */}
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1D4ED8] text-sm font-bold text-white shadow-sm">
          {initial}
        </div>

        <div className="hidden min-w-0 sm:block">
          <p className="max-w-[180px] truncate text-sm font-bold text-[#101B35]">
            {displayName}
          </p>

          <p className="max-w-[200px] truncate text-xs text-slate-400">
            {userEmail || "Compte Gérant"}
          </p>
        </div>
      </div>
    </header>
  );
}
