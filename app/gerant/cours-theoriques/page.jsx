import Link from "next/link";
import { CalendarDays, MapPin, Plus, Users } from "lucide-react";
import { requireGerantSeances } from "@/features/seances/server";
import { enrichirCoursTheoriques } from "@/features/seances/queries";
import { mettreAJourCoursTheorique } from "@/features/seances/actions/cours-theoriques";
import StatusBadge from "@/components/ui/StatusBadge";

export const metadata = { title: "Cours théoriques" };

const ETATS = {
  planifiee: { label: "Programmé", tone: "blue" },
  en_cours: { label: "En cours", tone: "amber" },
  terminee: { label: "Effectué", tone: "green" },
  annulee: { label: "Annulé", tone: "red" },
};

function dateEtHeure(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Lome", dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default async function CoursTheoriquesPage({ searchParams }) {
  const { admin } = await requireGerantSeances();
  const params = await searchParams;
  const { data, error } = await admin.from("cours_theoriques")
    .select("id, titre, description, lieu, moniteur_id, date_heure_debut, duree_prevue_minutes, statut, observations")
    .order("date_heure_debut", { ascending: false })
    .limit(500);

  if (error) {
    console.error("Chargement des cours théoriques :", error);
    throw new Error("Impossible de charger la planification des cours théoriques. As-tu exécuté la migration Phase 8 ?");
  }

  const cours = await enrichirCoursTheoriques(admin, data || []);
  const aVenir = cours.filter((item) => !["terminee", "annulee"].includes(item.statut) && new Date(item.date_heure_debut).getTime() >= Date.now());
  const historique = cours.filter((item) => !aVenir.some((upcoming) => upcoming.id === item.id));

  return (
    <div className="space-y-7">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-teal-700">Organisation pédagogique</p>
          <h1 className="mt-2 text-2xl font-bold text-[#101B35] sm:text-3xl">Cours théoriques</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Planifie les cours collectifs, affecte un moniteur et inscris les candidats concernés.</p>
        </div>
        <Link href="/gerant/cours-theoriques/nouveau" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"><Plus size={17} />Programmer un cours</Link>
      </header>

      {params?.created === "1" && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">Le cours théorique a été programmé et les candidats sélectionnés ont été inscrits.</p>}
      {params?.updated === "1" && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">Le statut du cours a été mis à jour.</p>}
      {params?.erreur && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-800">L'opération n'a pas abouti. Vérifie la migration Phase 8 et les informations du cours.</p>}

      <section className="grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm font-semibold text-slate-500">Cours enregistrés</p><p className="mt-3 text-3xl font-bold text-[#101B35]">{cours.length}</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm font-semibold text-slate-500">À venir</p><p className="mt-3 text-3xl font-bold text-blue-700">{aVenir.length}</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm font-semibold text-slate-500">Déjà effectués</p><p className="mt-3 text-3xl font-bold text-emerald-700">{cours.filter((item) => item.statut === "terminee").length}</p></article>
      </section>

      <SectionCours titre="À venir" description="Cours programmés et séances théoriques en cours." items={aVenir} />
      <SectionCours titre="Déjà effectués / historique" description="Cours terminés, annulés ou dont la date est passée." items={historique} />
    </div>
  );
}

function SectionCours({ titre, description, items }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-5 py-5"><h2 className="font-bold text-[#101B35]">{titre}</h2><p className="mt-1 text-xs text-slate-400">{description} · {items.length} cours</p></div>
      {!items.length ? <p className="px-5 py-9 text-sm text-slate-500">Aucun cours dans cette section.</p> : <div className="divide-y divide-slate-100">{items.map((cours) => {
        const statut = ETATS[cours.statut] || { label: cours.statut, tone: "slate" };
        const nomMoniteur = `${cours.moniteur?.personne?.prenom || ""} ${cours.moniteur?.personne?.nom || ""}`.trim() || "Moniteur";
        return <article key={cours.id} className="grid gap-4 px-5 py-5 lg:grid-cols-[minmax(0,1fr)_minmax(220px,0.7fr)] lg:items-center">
          <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-[#101B35]">{cours.titre}</h3><StatusBadge tone={statut.tone}>{statut.label}</StatusBadge></div><p className="mt-2 flex items-center gap-2 text-sm text-slate-600"><CalendarDays size={15} />{dateEtHeure(cours.date_heure_debut)} · {cours.duree_prevue_minutes} min</p><p className="mt-1 flex items-center gap-2 text-xs text-slate-500"><Users size={14}/>{cours.participants.length} candidat(s) · {nomMoniteur}</p>{cours.lieu && <p className="mt-1 flex items-center gap-2 text-xs text-slate-500"><MapPin size={14}/>{cours.lieu}</p>}{cours.description && <p className="mt-2 text-sm leading-6 text-slate-500">{cours.description}</p>}</div>
          {!["terminee", "annulee"].includes(cours.statut) && <form action={mettreAJourCoursTheorique} className="flex flex-wrap items-end gap-2 rounded-xl bg-slate-50 p-3"><input type="hidden" name="coursId" value={cours.id}/><label className="min-w-36 flex-1"><span className="text-xs font-semibold text-slate-600">Statut</span><select name="statut" defaultValue={cours.statut} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><option value="planifiee">Programmé</option><option value="en_cours">En cours</option><option value="terminee">Effectué</option><option value="annulee">Annulé</option></select></label><button className="rounded-lg bg-[#101B35] px-4 py-2.5 text-xs font-semibold text-white">Mettre à jour</button><label className="w-full"><span className="text-xs font-semibold text-slate-600">Compte rendu (facultatif)</span><input name="observations" defaultValue={cours.observations || ""} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" placeholder="Remarques sur le cours"/></label></form>}
        </article>;
      })}</div>}
    </section>
  );
}
