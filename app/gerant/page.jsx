
import {
  Users,
  UserRound,
  CarFront,
  CalendarDays,
  Wallet,
  BookOpen,
  ArrowRight,
} from "lucide-react";

const statistiques = [
  {
    titre: "Candidats actifs",
    valeur: "—",
    description: "Suivi des candidats",
    icon: Users,
  },
  {
    titre: "Moniteurs",
    valeur: "—",
    description: "Effectif des moniteurs",
    icon: UserRound,
  },
  {
    titre: "Véhicules disponibles",
    valeur: "—",
    description: "État du parc automobile",
    icon: CarFront,
  },
  {
    titre: "Séances du jour",
    valeur: "—",
    description: "Planning de conduite",
    icon: CalendarDays,
  },
];

const modules = [
  {
    titre: "Gestion des candidats",
    description: "Consulter et administrer les dossiers des candidats.",
    icon: Users,
  },
  {
    titre: "Gestion des moniteurs",
    description: "Organiser les informations relatives aux moniteurs.",
    icon: UserRound,
  },
  {
    titre: "Planning de conduite",
    description: "Programmer et suivre les séances de conduite.",
    icon: CalendarDays,
  },
  {
    titre: "Gestion des paiements",
    description: "Enregistrer les paiements et suivre les soldes.",
    icon: Wallet,
  },
  {
    titre: "Gestion pédagogique",
    description: "Administrer les questions et les examens blancs.",
    icon: BookOpen,
  },
];

export default function GerantPage() {
  return (
    <div className="space-y-8">
      {/* En-tête de la page */}
      <section>
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-[#0F766E]">
          Vue générale
        </p>

        <h1 className="text-2xl font-bold tracking-tight text-[#101B35] sm:text-3xl">
          Tableau de bord
        </h1>

        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
          Bienvenue dans votre espace de gestion AutoDesk.
          Retrouvez ici les principales informations de votre auto-école.
        </p>
      </section>

      {/* Indicateurs */}
      <section>
        <div className="mb-4">
          <h2 className="text-base font-bold text-[#101B35]">
            Aperçu de l&aposactivité
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Les données seront connectées aux modules de gestion.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {statistiques.map((stat) => {
            const Icon = stat.icon;

            return (
              <div
                key={stat.titre}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-500">
                    {stat.titre}
                  </p>

                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1D4ED8]/10 text-[#1D4ED8]">
                    <Icon size={20} />
                  </div>
                </div>

                <p className="mt-5 text-3xl font-bold tracking-tight text-[#101B35]">
                  {stat.valeur}
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  {stat.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Modules de gestion */}
      <section>
        <div className="mb-4">
          <h2 className="text-base font-bold text-[#101B35]">
            Modules de gestion
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Les principaux domaines d'administration de votre auto-école.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {modules.map((module) => {
            const Icon = module.icon;

            return (
              <div
                key={module.titre}
                className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"
              >
                <div className="flex items-start justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F6F8FC] text-[#1D4ED8]">
                    <Icon size={21} />
                  </div>

                  <ArrowRight
                    size={18}
                    className="text-slate-300 transition group-hover:translate-x-1 group-hover:text-[#1D4ED8]"
                  />
                </div>

                <h3 className="mt-5 text-sm font-bold text-[#101B35]">
                  {module.titre}
                </h3>

                <p className="mt-2 text-xs leading-5 text-slate-500">
                  {module.description}
                </p>

                <p className="mt-4 text-[11px] font-semibold text-[#0F766E]">
                  Module à développer
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Activité récente */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-bold text-[#101B35]">
          Activité récente
        </h2>

        <div className="py-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-50 text-slate-400">
            <CalendarDays size={22} />
          </div>

          <p className="mt-3 text-sm font-semibold text-slate-600">
            Aucune activité à afficher
          </p>

          <p className="mt-1 text-xs text-slate-400">
            Les dernières opérations apparaîtront ici lorsque les modules seront opérationnels.
          </p>
        </div>
      </section>
    </div>
  );
}
