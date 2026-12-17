import Link from "next/link";
import {
  ArrowUpRight,
  UserRound,
  Clock3,
  GraduationCap,
  Users,
} from "lucide-react";
import { requireGerant } from "@/features/candidats/server";

const statistiques = [
  {
    key: "total",
    titre: "Candidats inscrits",
    description: "Tous les dossiers enregistrés",
    icon: Users,
    iconStyle: "bg-blue-50 text-[#1D4ED8]",
  },
  {
    key: "actifs",
    titre: "En formation",
    description: "Candidats actuellement actifs",
    icon: GraduationCap,
    iconStyle: "bg-teal-50 text-[#0F766E]",
  },
  {
    key: "attente",
    titre: "En attente",
    description: "Inscriptions à traiter",
    icon: Clock3,
    iconStyle: "bg-amber-50 text-amber-700",
  },
  {
    key: "moniteurs",
    titre: "Moniteurs enregistrés",
    description: "Effectif de l'équipe pédagogique",
    icon: UserRound,
    iconStyle: "bg-emerald-50 text-emerald-700",
  },
];

async function compterCandidats(admin, statut) {
  let requete = admin
    .from("candidats")
    .select("id", { count: "exact", head: true });

  if (statut) {
    requete = requete.eq("statut", statut);
  }

  const { count, error } = await requete;

  if (error) {
    console.error(`Erreur de comptage des candidats (${statut || "tous"}) :`, error);
    return null;
  }

  return count ?? 0;
}

async function compterMoniteurs(admin) {
  const { count, error } = await admin
    .from("moniteurs")
    .select("id", { count: "exact", head: true });

  if (error) {
    console.error("Erreur de comptage des moniteurs :", error);
    return null;
  }

  return count ?? 0;
}

export default async function GerantPage() {
  const { admin } = await requireGerant();

  const [total, actifs, attente, moniteurs] = await Promise.all([
    compterCandidats(admin, null),
    compterCandidats(admin, "actif"),
    compterCandidats(admin, "en_attente"),
    compterMoniteurs(admin),
  ]);

  const valeurs = { total, actifs, attente, moniteurs };
  const donneesIndisponibles = Object.values(valeurs).some(
    (valeur) => valeur === null
  );

  const dateAujourdhui = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lome",
  }).format(new Date());

  return (
    <div className="space-y-8">
      {/* En-tête de la page */}
      <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0F766E]">
            Espace de gestion
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#101B35] sm:text-3xl">
            Tableau de bord
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Retrouvez en un coup d'œil la situation des inscriptions de votre auto-école.
          </p>
        </div>

        <p className="text-sm font-medium capitalize text-slate-500">
          {dateAujourdhui}
        </p>
      </section>

      {/* Bandeau principal */}
      <section className="relative overflow-hidden rounded-3xl bg-[#101B35] px-6 py-7 text-white shadow-sm sm:px-8 sm:py-8">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full border-[32px] border-white/[0.045]" />
        <div className="pointer-events-none absolute -bottom-36 right-40 h-64 w-64 rounded-full border-[28px] border-[#0F766E]/20" />

        <div className="relative z-10 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-300">
            AutoDesk · Gestion administrative
          </p>
          <h2 className="mt-3 text-xl font-bold leading-snug sm:text-2xl">
            Une vision claire de vos inscriptions.
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">
            Consultez les dossiers, suivez les statuts de formation et accédez rapidement à la gestion des candidats.
          </p>
        </div>
      </section>

      {/* Indicateurs réels */}
      <section>
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-[#101B35]">
              Situation des candidats
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Indicateurs calculés à partir des dossiers enregistrés.
            </p>
          </div>
          <Link
            href="/gerant/candidats"
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#1D4ED8] transition hover:text-blue-800"
          >
            Voir tous les candidats <ArrowUpRight size={16} />
          </Link>
        </div>

        {donneesIndisponibles && (
          <p role="status" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Certaines statistiques n'ont pas pu être chargées. Vérifie les autorisations Supabase et consulte le terminal.
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {statistiques.map((stat) => {
            const Icon = stat.icon;
            const valeur = valeurs[stat.key];

            return (
              <article
                key={stat.key}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-600">
                      {stat.titre}
                    </p>
                    <p className="mt-4 text-3xl font-bold tracking-tight text-[#101B35]">
                      {valeur === null ? "—" : valeur.toLocaleString("fr-FR")}
                    </p>
                  </div>
                  <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${stat.iconStyle}`}>
                    <Icon size={21} strokeWidth={1.9} />
                  </div>
                </div>
                <p className="mt-3 text-xs leading-5 text-slate-400">
                  {stat.description}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Accès rapide au module disponible */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#1D4ED8]">
              <Users size={23} />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#101B35]">
                Gestion des candidats
              </h2>
              <p className="mt-1 max-w-xl text-sm leading-6 text-slate-500">
                Enregistrez de nouveaux candidats, consultez leurs dossiers et suivez leur situation administrative.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Link
              href="/gerant/candidats"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-[#101B35] transition hover:bg-slate-50"
            >
              Consulter la liste
            </Link>
            <Link
              href="/gerant/candidats/nouveau"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              Enregistrer un candidat <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* Accès rapide au module Moniteurs */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#0F766E]">
              <UserRound size={23} />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#101B35]">
                Gestion des moniteurs
              </h2>
              <p className="mt-1 max-w-xl text-sm leading-6 text-slate-500">
                Enregistrez les moniteurs, gérez leurs informations professionnelles et leurs accès à AutoDesk.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Link
              href="/gerant/moniteurs"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-[#101B35] transition hover:bg-slate-50"
            >
              Consulter la liste
            </Link>
            <Link
              href="/gerant/moniteurs/nouveau"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-3 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              Enregistrer un moniteur <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
