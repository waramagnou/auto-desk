
import {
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
  LockKeyhole,
} from "lucide-react";

export const gerantNavigation = [
  {
    title: "Général",
    items: [
      {
        label: "Tableau de bord",
        href: "/gerant",
        icon: LayoutDashboard,
        enabled: true,
      },
    ],
  },
  {
    title: "Administration",
    items: [
      {
        label: "Candidats",
        href: "/gerant/candidats",
        icon: Users,
        enabled: true,
      },
      {
        label: "Moniteurs",
        href: "/gerant/moniteurs",
        icon: UserRound,
        enabled: true,
      },
      {
        label: "Véhicules",
        href: "/gerant/vehicules",
        icon: CarFront,
        enabled: true,
      },
      {
        label: "Comptes utilisateurs",
        href: "/gerant/comptes",
        icon: FolderOpen,
        enabled: false,
      },
    ],
  },
  {
    title: "Organisation",
    items: [
      {
        label: "Séances de conduite",
        href: "/gerant/seances",
        icon: CalendarDays,
        enabled: true,
      },
    ],
  },
  {
    title: "Finances",
    items: [
      {
        label: "Paiements",
        href: "/gerant/paiements",
        icon: Wallet,
        enabled: true,
      },
    ],
  },
  {
    title: "Pédagogie",
    items: [
      {
        label: "Banque de questions",
        href: "/gerant/pedagogie/questions",
        icon: BookOpen,
        enabled: true,
      },
      {
        label: "Examens blancs",
        href: "/gerant/pedagogie/examens",
        icon: ClipboardList,
        enabled: true,
      },
    ],
  },
  {
    title: "Pilotage",
    items: [
      {
        label: "Statistiques",
        href: "/gerant/statistiques",
        icon: ChartColumn,
        enabled: false,
      },
      {
        label: "Paramètres",
        href: "/gerant/parametres",
        icon: Settings,
        enabled: false,
      },
    ],
  },
];


export const moniteurNavigation = [
  {
    title: "Moniteur",
    items: [
      {
        label: "Tableau de bord",
        href: "/moniteur",
        icon: LayoutDashboard,
        enabled: true,
      },
      {
        label: "Mon planning",
        href: "/moniteur/planning",
        icon: CalendarDays,
        enabled: true,
      },
      {
        label: "Mot de passe",
        href: "/moniteur/securite",
        icon: LockKeyhole,
        enabled: true,
      },
    ],
  },
];

export const candidatNavigation = [
  {
    title: "Mon espace",
    items: [
      { label: "Tableau de bord", href: "/candidat", icon: LayoutDashboard, enabled: true },
      { label: "Examens blancs", href: "/candidat/examens", icon: ClipboardList, enabled: true },
      { label: "Historique des examens", href: "/candidat/examens/historique", icon: ChartColumn, enabled: true },
      { label: "Mon planning", href: "/candidat/planning", icon: CalendarDays, enabled: true },
      { label: "Mot de passe", href: "/candidat/securite", icon: LockKeyhole, enabled: true },
    ],
  },
];
