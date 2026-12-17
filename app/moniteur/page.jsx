import Link from "next/link";
import { CalendarDays, Clock3, ClipboardCheck, ArrowUpRight } from "lucide-react";
import { requireRole } from "@/features/auth/server";
import { formatNumber } from "@/lib/utils/formatters";

export default async function MoniteurPage() {
  const { profile, admin } = await requireRole("moniteur");

  const { data: moniteur, error: moniteurError } = await admin
    .from("moniteurs")
    .select("id, numero_matricule")
    .eq("personne_id", profile.personne_id)
    .maybeSingle();

  if (moniteurError) {
    console.error("Dossier moniteur :", moniteurError);
    throw new Error("Impossible de charger le dossier du moniteur.");
  }

  const stats = { total: 0, planifiees: 0, terminees: 0 };

  if (moniteur) {
    const [totalResult, plannedResult, completedResult] = await Promise.all([
      admin.from("seances_conduite")
        .select("id", { count: "exact", head: true })
        .eq("moniteur_id", moniteur.id),
      admin.from("seances_conduite")
        .select("id", { count: "exact", head: true })
        .eq("moniteur_id", moniteur.id)
        .eq("statut", "planifiee"),
      admin.from("seances_conduite")
        .select("id", { count: "exact", head: true })
        .eq("moniteur_id", moniteur.id)
        .eq("statut", "terminee"),
    ]);

    for (const result of [totalResult, plannedResult, completedResult]) {
      if (result.error) {
        console.error("Statistiques des séances moniteur :", result.error);
        throw new Error("Impossible de charger les statistiques des séances.");
      }
    }

    stats.total = totalResult.count || 0;
    stats.planifiees = plannedResult.count || 0;
    stats.terminees = completedResult.count || 0;
  }

  const cards = [
    { label: "Séances attribuées", value: stats.total, icon: CalendarDays },
    { label: "Séances planifiées", value: stats.planifiees, icon: Clock3 },
    { label: "Séances terminées", value: stats.terminees, icon: ClipboardCheck },
  ];

  return (
    <div className="space-y-8">
      <section>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0F766E]">
          Espace de travail
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#101B35] sm:text-3xl">
          Tableau de bord
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Retrouvez votre activité et les séances qui vous sont attribuées.
        </p>
        {moniteur?.numero_matricule && (
          <p className="mt-2 text-xs font-semibold text-slate-400">
            Matricule : {moniteur.numero_matricule}
          </p>
        )}
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(({ label, value, icon: Icon }) => (
          <article key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-slate-600">{label}</p>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#1D4ED8]">
                <Icon size={21} />
              </div>
            </div>
            <p className="mt-5 text-3xl font-bold tracking-tight text-[#101B35]">
              {formatNumber(value)}
            </p>
          </article>
        ))}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-bold text-[#101B35]">Mon planning</h2>
            <p className="mt-1 text-sm text-slate-500">
              Consulte les séances de conduite qui te sont attribuées.
            </p>
          </div>
          <Link
            href="/moniteur/planning"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Ouvrir mon planning <ArrowUpRight size={16} />
          </Link>
        </div>
      </section>
    </div>
  );
}
