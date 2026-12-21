import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  CarFront,
  GraduationCap,
  Users,
  UserRound,
  Wallet,
  BookOpenCheck,
} from "lucide-react";
import { requireGerant } from "@/features/candidats/server";
import { formatCurrency, formatNumber } from "@/lib/utils/formatters";

export const metadata = { title: "Tableau de bord — Administrateur" };

const indicateurs = [
  {
    key: "candidats_inscrits",
    label: "Candidats inscrits",
    description: "Dossiers enregistrés dans l'auto-école",
    icon: Users,
    iconClass: "bg-blue-50 text-blue-700",
  },
  {
    key: "moniteurs_enregistres",
    label: "Moniteurs enregistrés",
    description: "Effectif de l'équipe pédagogique",
    icon: UserRound,
    iconClass: "bg-violet-50 text-violet-700",
  },
  {
    key: "vehicules_disponibles",
    label: "Véhicules disponibles",
    description: "Véhicules actuellement déclarés disponibles",
    icon: CarFront,
    iconClass: "bg-teal-50 text-teal-700",
  },
  {
    key: "seances_programmees",
    label: "Séances programmées",
    description: "Séances prévues dans le planning",
    icon: CalendarDays,
    iconClass: "bg-amber-50 text-amber-700",
  },
];

function valeurOuTiret(value) {
  return value === null || value === undefined ? "—" : formatNumber(value);
}

export default async function GerantPage() {
  const { admin } = await requireGerant();
  const { data, error } = await admin
    .from("vue_tableau_de_bord_gerant")
    .select("candidats_inscrits, moniteurs_enregistres, vehicules_disponibles, seances_programmees, cout_total_formation, total_encaisse, solde_restant")
    .maybeSingle();

  if (error) {
    console.error("Chargement du tableau de bord de l'administrateur :", error);
  }

  const dateAujourdhui = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lome",
  }).format(new Date());

  return (
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0F766E]">Espace de gestion</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#101B35] sm:text-3xl">Tableau de bord</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Une vue synthétique de l'activité administrative, pédagogique et financière de votre auto-école.</p>
        </div>
        <p className="text-sm font-medium capitalize text-slate-500">{dateAujourdhui}</p>
      </section>

      <section className="relative overflow-hidden rounded-3xl bg-[#101B35] px-6 py-7 text-white shadow-sm sm:px-8 sm:py-9">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full border-[32px] border-white/[0.045]" />
        <div className="pointer-events-none absolute -bottom-36 right-40 h-64 w-64 rounded-full border-[28px] border-[#0F766E]/20" />
        <div className="relative z-10 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-300">AutoDesk · Pilotage de l'auto-école</p>
          <h2 className="mt-3 text-xl font-bold leading-snug sm:text-2xl">Toutes les informations essentielles, au même endroit.</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">Suivez les effectifs, la disponibilité du parc automobile, les séances à venir et la situation globale des règlements.</p>
        </div>
      </section>

      {error && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
          Les indicateurs n'ont pas pu être chargés. Vérifiez que le script <strong>phase6-sans-categories-examens-par-code.sql</strong> a bien été exécuté dans Supabase, puis rechargez cette page.
        </div>
      )}

      <section className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#101B35]">Indicateurs clés</h2>
          <p className="mt-1 text-xs text-slate-400">Données actualisées à partir de la base Supabase.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {indicateurs.map((item) => {
            const Icon = item.icon;
            return (
              <article key={item.key} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-600">{item.label}</p>
                    <p className="mt-4 text-3xl font-bold tracking-tight text-[#101B35]">{valeurOuTiret(data?.[item.key])}</p>
                  </div>
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${item.iconClass}`}><Icon size={21} strokeWidth={1.9} /></span>
                </div>
                <p className="mt-3 text-xs leading-5 text-slate-400">{item.description}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Wallet size={22} /></span>
            <div>
              <h2 className="font-bold text-[#101B35]">Situation globale des paiements</h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">Montants cumulés pour l'ensemble des dossiers candidats.</p>
            </div>
          </div>
          <Link href="/gerant/paiements" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 transition hover:text-blue-900">Consulter les paiements <ArrowUpRight size={16} /></Link>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-semibold text-slate-500">Coût total des formations</p>
            <p className="mt-2 text-xl font-bold tracking-tight text-[#101B35]">{data ? formatCurrency(data.cout_total_formation) : "—"}</p>
          </div>
          <div className="rounded-xl bg-emerald-50/70 p-4">
            <p className="text-xs font-semibold text-emerald-800">Total encaissé</p>
            <p className="mt-2 text-xl font-bold tracking-tight text-emerald-900">{data ? formatCurrency(data.total_encaisse) : "—"}</p>
          </div>
          <div className="rounded-xl bg-amber-50/80 p-4">
            <p className="text-xs font-semibold text-amber-800">Solde restant à encaisser</p>
            <p className="mt-2 text-xl font-bold tracking-tight text-amber-950">{data ? formatCurrency(data.solde_restant) : "—"}</p>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div><h2 className="text-base font-bold text-[#101B35]">Accès rapides</h2><p className="mt-1 text-xs text-slate-400">Accédez directement aux principaux modules de gestion.</p></div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            { href: "/gerant/candidats", title: "Candidats", text: "Dossiers et inscriptions", icon: Users, tone: "bg-blue-50 text-blue-700" },
            { href: "/gerant/moniteurs", title: "Moniteurs", text: "Équipe pédagogique", icon: GraduationCap, tone: "bg-violet-50 text-violet-700" },
            { href: "/gerant/seances", title: "Séances", text: "Planning de conduite", icon: CalendarDays, tone: "bg-amber-50 text-amber-700" },
            { href: "/gerant/pedagogie/questions", title: "Code de la route", text: "Banque de questions", icon: BookOpenCheck, tone: "bg-teal-50 text-teal-700" },
          ].map((item) => {
            const Icon = item.icon;
            return <Link key={item.href} href={item.href} className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"><span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.tone}`}><Icon size={19} /></span><span className="min-w-0 flex-1"><span className="block text-sm font-bold text-[#101B35]">{item.title}</span><span className="mt-1 block text-xs text-slate-500">{item.text}</span></span><ArrowUpRight size={16} className="text-slate-300 transition group-hover:text-blue-700" /></Link>;
          })}
        </div>
      </section>
    </div>
  );
}
