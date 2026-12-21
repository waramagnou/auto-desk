"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  X,
  LayoutDashboard,
  Users,
  UserRound,
  CarFront,
  CalendarDays,
  Wallet,
  FolderOpen,
  BookOpen,
  ClipboardList,
  ChartColumn,
  Settings,
} from "lucide-react";
import { gerantNavigation } from "./navigation";
import ProfileMenu from "./ProfileMenu";

// Les icônes sont résolues dans ce composant client. Les layouts serveur
// ne transmettent donc que des chaînes simples au lieu de composants React.
const ICON_COMPONENTS = {
  LayoutDashboard,
  Users,
  UserRound,
  CarFront,
  CalendarDays,
  Wallet,
  FolderOpen,
  BookOpen,
  ClipboardList,
  ChartColumn,
  Settings,
};

export default function Sidebar({
  isOpen,
  onClose,
  navigation = gerantNavigation,
  spaceLabel = "Espace Administrateur",
  homeHref = "/gerant",
  collapsed = false,
  userName = "Utilisateur",
  userEmail = null,
}) {
  const pathname = usePathname();

  const isActive = (href) => {
    if (href === homeHref) return pathname === homeHref;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <aside
      className={`print:hidden fixed inset-y-0 left-0 z-50 flex w-[280px] flex-col border-r border-slate-200 bg-white shadow-xl transition-all duration-300 lg:translate-x-0 ${
        isOpen ? "translate-x-0" : "-translate-x-full"
      } ${collapsed ? "lg:w-[84px]" : "lg:w-[280px]"}`}
    >
      <div className={`flex h-[76px] shrink-0 items-center justify-between border-b border-slate-100 ${collapsed ? "px-3" : "px-5"}`}>
        <Link
          href={homeHref}
          onClick={onClose}
          title="AutoDesk — Tableau de bord"
          className={`flex h-[56px] min-w-0 flex-1 items-center justify-center rounded-xl bg-white px-2 py-1 ${collapsed ? "lg:hidden" : ""}`}
        >
          <Image
            src="/images/logo-autodesk.webp"
            alt="AutoDesk"
            width={190}
            height={60}
            priority
            className="h-[49px] w-full object-contain"
          />
        </Link>

        {collapsed && (
          <Link
            href={homeHref}
            onClick={onClose}
            aria-label="AutoDesk — Tableau de bord"
            className="hidden h-11 w-11 items-center justify-center rounded-xl bg-[#101B35] text-lg font-extrabold text-white lg:flex"
          >
            A
          </Link>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer le menu"
          className="ml-2 rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
        >
          <X size={20} />
        </button>
      </div>

      <nav className={`flex-1 overflow-y-auto py-6 ${collapsed ? "px-3" : "px-4"}`}>
        {navigation.map((group) => {
          const visibleItems = group.items.filter((item) => item.enabled);
          if (visibleItems.length === 0) return null;

          return (
            <div key={group.title} className="mb-6">
              <p className={`mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400 ${collapsed ? "lg:hidden" : ""}`}>
                {group.title}
              </p>
              <div className="space-y-1.5">
                {visibleItems.map((item) => {
                  const Icon = ICON_COMPONENTS[item.icon];
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onClose}
                      title={collapsed ? item.label : undefined}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-xl py-3.5 text-[13px] font-semibold transition-all duration-200 ${
                        collapsed ? "justify-start px-4 lg:justify-center lg:px-2" : "px-4"
                      } ${
                        active
                          ? "bg-blue-50 text-[#1D4ED8] shadow-sm"
                          : "text-slate-600 hover:bg-slate-50 hover:text-[#101B35]"
                      }`}
                    >
                      {Icon ? <Icon size={19} strokeWidth={1.9} className="shrink-0" /> : null}
                      <span className={collapsed ? "lg:sr-only" : ""}>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className={`shrink-0 border-t border-slate-100 ${collapsed ? "p-3" : "p-4"}`}>
        <div className={`mb-3 rounded-xl border border-slate-100 bg-[#F6F8FC] p-3.5 ${collapsed ? "lg:hidden" : ""}`}>
          <p className="text-sm font-semibold text-[#101B35]">{spaceLabel}</p>
          <p className="mt-1 text-[11px] text-slate-500">AutoDesk · Espace de travail</p>
        </div>
        <ProfileMenu
          userName={userName}
          userEmail={userEmail}
          profileHref={`${homeHref}/profil`}
          collapsed={collapsed}
        />
      </div>
    </aside>
  );
}
