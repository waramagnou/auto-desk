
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
        enabled: false,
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
        enabled: false,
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
        enabled: false,
      },
    ],
  },
  {
    title: "Pédagogie",
    items: [
      {
        label: "Catégories",
        href: "/gerant/pedagogie/categories",
        icon: FolderOpen,
        enabled: false,
      },
      {
        label: "Banque de questions",
        href: "/gerant/pedagogie/questions",
        icon: BookOpen,
        enabled: false,
      },
      {
        label: "Examens blancs",
        href: "/gerant/pedagogie/examens",
        icon: ClipboardList,
        enabled: false,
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
    ],
  },
];
