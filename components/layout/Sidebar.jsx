
"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { gerantNavigation } from "./navigation";
import LogoutButton from "./LogoutButton";

export default function Sidebar({
  isOpen,
  onClose,
  navigation = gerantNavigation,
  spaceLabel = "Espace Gérant",
  homeHref = "/gerant",
}) {
  const pathname = usePathname();

  const isActive = (href) => {
    if (href === homeHref) return pathname === homeHref;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-50 flex w-[280px] flex-col border-r border-slate-200 bg-white shadow-xl transition-transform duration-300 lg:translate-x-0 ${
        isOpen ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      {/* Logo */}
      <div className="flex h-[88px] shrink-0 items-center justify-between border-b border-slate-100 px-5">
        <Link
          href={homeHref}
          onClick={onClose}
          className="flex h-[60px] w-full items-center justify-center rounded-xl bg-white px-3 py-1"
        >
          <Image
            src="/images/logo-autodesk.webp"
            alt="AutoDesk"
            width={190}
            height={60}
            priority
            className="h-[52px] w-full object-contain"
          />
        </Link>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer le menu"
          className="ml-2 rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
        >
          <X size={20} />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-4 py-7">
        {navigation.map((group) => {
          // N'afficher que les rubriques déjà disponibles
          const visibleItems = group.items.filter((item) => item.enabled);

          if (visibleItems.length === 0) return null;

          return (
            <div key={group.title} className="mb-7">
              <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                {group.title}
              </p>

              <div className="space-y-1.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onClose}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-xl px-4 py-3.5 text-[13px] font-semibold transition-all duration-200 ${
                        active
                          ? "bg-blue-50 text-[#1D4ED8] shadow-sm"
                          : "text-slate-600 hover:bg-slate-50 hover:text-[#101B35]"
                      }`}
                    >
                      <Icon size={19} strokeWidth={1.9} />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Pied du menu */}
      <div className="shrink-0 border-t border-slate-100 p-4">
        <div className="mb-3 rounded-xl border border-slate-100 bg-[#F6F8FC] p-3.5">
          <p className="text-sm font-semibold text-[#101B35]">
            {spaceLabel}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            AutoDesk · Espace de travail
          </p>
        </div>

        <LogoutButton />
      </div>
    </aside>
  );
}
