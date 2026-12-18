import Link from "next/link";
import { ArrowUpRight, CalendarDays, CheckCircle2, Clock3, GraduationCap, Users } from "lucide-react";
import { requireRole } from "@/features/auth/server";
import { enrichirSeances } from "@/features/seances/queries";
import { SEANCE_STATUSES } from "@/features/seances/constants";
import { formatNumber } from "@/lib/utils/formatters";

function dateEtHeure(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Lome", dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default async function MoniteurPage() {
  const { profile, admin } = await requireRole("moniteur");
  const [moniteurResult, personneResult] = await Promise.all([
    admin.from("moniteurs").select("id, numero_matricule").eq("personne_id", profile.personne_id).maybeSingle(),
    admin.from("personnes").select("nom, prenom").eq("id", profile.personne_id).maybeSingle(),
  ]);

  if (moniteurResult.error) {
    console.error("Dossier moniteur :", moniteurResult.error);
    throw new Error("Impossible de charger le dossier du moniteur.");
  }

  const moniteur = moniteurResult.data;
  let seances = [];
  if (moniteur) {
    const { data, error } = await admin
      .from("seances_conduite")
      .select("id, candidat_id, moniteur_id, vehicule_id, date_heure_debut, duree_prevue_minutes, duree_reelle_minutes, statut, observations")
      .eq("moniteur_id", moniteur.id)
      .order("date_heure_debut", { ascending: true })
      .limit(300);
    if (error) {
      console.error("Séances du moniteur :", error);
      throw new Error("Impossible de charger les séances attribuées.");
    }
    seances = await enrichirSeances(admin, data || []);
  }

  const maintenant = Date.now();
  const programmees = seances.filter((item) => item.statut === "planifiee");
  const aVenir = programmees.filter((item) => new Date(item.date_heure_debut).getTime() >= maintenant).slice(0, 6);
  const terminees = seances.filter((item) => item.statut === "terminee");
  const heuresEnMinutes = terminees.reduce((total, item) => total + Number(item.duree_reelle_minutes || item.duree_prevue_minutes || 0), 0);
  const heures = Math.floor(heuresEnMinutes / 60);
  const minutes = heuresEnMinutes % 60;
  const candidats = new Map();
  for (const seance of seances) {
    if (seance.candidat?.id) candidats.set(seance.candidat.id, seance.candidat);
  }
  const nom = personneResult.data ? `${personneResult.data.prenom || ""} ${personneResult.data.nom || ""}`.trim() : "Moniteur";

  const cartes = [
    { label: "Séances planifiées", value: formatNumber(programmees.length), icon: CalendarDays, tone: "bg-blue-50 text-blue-700" },
    { label: "Candidats affectés", value: formatNumber(candidats.size), icon: Users, tone: "bg-violet-50 text-violet-700" },
    { label: "Séances effectuées", value: formatNumber(terminees.length), icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-700" },
    { label: "Heures enregistrées", value: `${heures} h ${minutes.toString().padStart(2, "0")}`, icon: Clock3, tone: "bg-amber-50 text-amber-700" },
  ];

  return (
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0F766E]">Espace moniteur</p><h1 className="mt-2 text-2xl font-bold tracking-tight text-[#101B35] sm:text-3xl">Bienvenue {nom}</h1><p className="mt-2 text-sm leading-6 text-slate-500">Consulte ton planning, les candidats qui te sont affectés et tes heures de conduite enregistrées.</p>{moniteur?.numero_matricule && <p className="mt-2 text-xs font-semibold text-slate-400">Matricule : {moniteur.numero_matricule}</p>}</div><Link href="/moniteur/planning" className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700">Ouvrir mon planning <ArrowUpRight size={16} /></Link></section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cartes.map(({ label, value, icon: Icon, tone }) => <article key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold text-slate-600">{label}</p><span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}><Icon size={20} /></span></div><p className="mt-5 text-3xl font-bold tracking-tight text-[#101B35]">{value}</p></article>)}</section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="flex items-center justify-between border-b border-slate-100 px-5 py-5"><div><h2 className="font-bold text-[#101B35]">Prochaines séances</h2><p className="mt-1 text-xs text-slate-400">Les prochaines séances de conduite qui te sont attribuées.</p></div><CalendarDays className="text-blue-700" size={20} /></div>{aVenir.length === 0 ? <p className="px-5 py-10 text-sm text-slate-500">Aucune séance programmée à venir.</p> : <div className="divide-y divide-slate-100">{aVenir.map((seance) => { const statut = SEANCE_STATUSES[seance.statut] || { label: seance.statut }; const nomCandidat = `${seance.candidat?.personne?.prenom || ""} ${seance.candidat?.personne?.nom || ""}`.trim(); return <div key={seance.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-bold text-[#101B35]">{dateEtHeure(seance.date_heure_debut)}</p><p className="mt-1 text-xs text-slate-500">{nomCandidat || "Candidat"} · {seance.vehicule?.immatriculation || "Véhicule non renseigné"}</p></div><span className="w-fit rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-semibold text-blue-700">{statut.label || "Programmée"} · {seance.duree_prevue_minutes} min</span></div>; })}</div>}</article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><GraduationCap size={20} /></span><h2 className="font-bold text-[#101B35]">Candidats affectés</h2></div>{candidats.size === 0 ? <p className="mt-4 text-sm leading-6 text-slate-500">Les candidats associés à tes séances apparaîtront ici.</p> : <div className="mt-4 space-y-3">{[...candidats.values()].slice(0, 8).map((candidat) => { const n = `${candidat.personne?.prenom || ""} ${candidat.personne?.nom || ""}`.trim(); return <div key={candidat.id} className="flex items-start gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">{(n || "C").slice(0, 1).toUpperCase()}</span><div className="min-w-0"><p className="truncate text-sm font-semibold text-[#101B35]">{n || "Candidat"}</p><p className="text-xs text-slate-400">Dossier {candidat.numero_dossier || "—"}</p></div></div>; })}</div>}<Link href="/moniteur/planning" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900">Consulter toutes les séances <ArrowUpRight size={15} /></Link></article>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-start gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><Clock3 size={21} /></span><div><h2 className="font-bold text-[#101B35]">Suivi des heures effectuées</h2><p className="mt-1 text-xs leading-5 text-slate-500">Le total est calculé à partir des durées réelles enregistrées pour les séances terminées.</p></div></div><p className="text-2xl font-extrabold text-[#101B35]">{heures} h {minutes.toString().padStart(2, "0")}</p></div></section>
    </div>
  );
}
