"use client";

import { Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";

export default function Header({
  userEmail,
  userName,
  onOpenSidebar,
  onToggleSidebar,
  sidebarCollapsed = false,
  spaceLabel = "Espace Gérant",
}) {
  const displayName = userName || "Utilisateur";
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Ouvrir le menu"
          className="rounded-xl p-2 text-[#101B35] transition hover:bg-slate-100 lg:hidden"
        >
          <Menu size={21} />
        </button>

        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={sidebarCollapsed ? "Déployer le menu latéral" : "Rétracter le menu latéral"}
          title={sidebarCollapsed ? "Déployer le menu" : "Rétracter le menu"}
          aria-pressed={sidebarCollapsed}
          className="hidden rounded-xl p-2 text-slate-600 transition hover:bg-slate-100 hover:text-[#101B35] lg:inline-flex"
        >
          {sidebarCollapsed ? <PanelLeftOpen size={21} /> : <PanelLeftClose size={21} />}
        </button>

        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-[#101B35]">{spaceLabel}</p>
          <p className="mt-0.5 hidden text-xs text-slate-400 sm:block">
            Espace de travail AutoDesk
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1D4ED8] text-sm font-bold text-white shadow-sm">
          {initial}
        </div>
        <div className="hidden min-w-0 sm:block">
          <p className="max-w-[180px] truncate text-sm font-bold text-[#101B35]">
            {displayName}
          </p>
          <p className="max-w-[200px] truncate text-xs text-slate-400">
            {userEmail || "Compte utilisateur"}
          </p>
        </div>
      </div>
    </header>
  );
}
