import Link from "next/link";
import { CalendarDays, Mail, MapPin, Phone, Users } from "lucide-react";
import { requireRole } from "@/features/auth/server";
import { chargerCandidatsAffectesMoniteur } from "@/features/moniteurs/queries";
import { CANDIDAT_STATUS_PRESENTATION, STATUT_DOSSIER_PRESENTATION } from "@/features/candidats/constants";
import PageHeading from "@/components/ui/PageHeading";

export const metadata = { title: "Mes candidats" };

function dateFr(value) {
  if (!value) return "Non renseignée";
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Africa/Lome",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

export default async function MoniteurCandidatsPage({ searchParams }) {
  const { profile, admin } = await requireRole("moniteur");
  const params = await searchParams;
  const recherche = typeof params?.q === "string" ? params.q.trim().toLocaleLowerCase("fr") : "";

  const { data: moniteur, error: moniteurError } = await admin
    .from("moniteurs")
    .select("id")
    .eq("personne_id", profile.personne_id)
    .maybeSingle();

  if (moniteurError) {
    console.error("Dossier du moniteur :", moniteurError);
    throw new Error("Impossible de charger le dossier du moniteur.");
  }

  const candidats = await chargerCandidatsAffectesMoniteur(admin, moniteur?.id);
  const filtres = candidats.filter((candidat) => {
    const personne = candidat.personne || {};
    const texte = [
      personne.prenom,
      personne.nom,
      personne.email,
      personne.telephone,
      candidat.numero_dossier,
      candidat.categorie_permis,
    ].filter(Boolean).join(" ").toLocaleLowerCase("fr");
    return !recherche || texte.includes(recherche);
  });

  return (
    <div className="space-y-7">
      <PageHeading
        eyebrow="Suivi pédagogique"
        title="Mes candidats"
        description="Consulte les dossiers et les coordonnées des candidats qui te sont attribués par les séances de conduite et les cours théoriques."
      />

      <section className="grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-500">Candidats attribués</p><Users size={20} className="text-violet-700" /></div>
          <p className="mt-4 text-3xl font-bold text-[#101B35]">{candidats.length}</p>
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-500">Dossiers complets</p><span className="text-xs font-bold text-emerald-700">Vérifiés</span></div>
          <p className="mt-4 text-3xl font-bold text-emerald-700">{candidats.filter((item) => item.statut_dossier === "complet").length}</p>
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-500">En formation</p><span className="text-xs font-bold text-blue-700">Actifs</span></div>
          <p className="mt-4 text-3xl font-bold text-blue-700">{candidats.filter((item) => item.statut === "actif").length}</p>
        </article>
      </section>

      <form method="GET" className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
        <label className="min-w-0 flex-1"><span className="sr-only">Rechercher un candidat</span><input type="search" name="q" defaultValue={params?.q || ""} placeholder="Nom, dossier, téléphone, e-mail ou catégorie…" className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></label>
        <button className="rounded-xl bg-[#101B35] px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800">Rechercher</button>
      </form>

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3"><div><h2 className="text-lg font-bold text-[#101B35]">Liste des candidats</h2><p className="mt-1 text-sm text-slate-500">{filtres.length} dossier(s) correspondant(s).</p></div><Link href="/moniteur/resultats" className="text-sm font-semibold text-blue-700 hover:text-blue-900">Voir les résultats des examens →</Link></div>
        {!filtres.length ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center"><Users className="mx-auto text-slate-300" size={34}/><h3 className="mt-3 font-semibold text-[#101B35]">Aucun candidat attribué</h3><p className="mt-1 text-sm text-slate-500">Les candidats apparaîtront ici lorsqu'une séance de conduite ou un cours théorique te sera attribué.</p></div>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {filtres.map((candidat) => {
              const personne = candidat.personne || {};
              const nom = `${personne.prenom || ""} ${personne.nom || ""}`.trim() || "Candidat";
              const statut = CANDIDAT_STATUS_PRESENTATION[candidat.statut] || { label: candidat.statut || "Non renseigné", className: "bg-slate-100 text-slate-600" };
              const dossier = STATUT_DOSSIER_PRESENTATION[candidat.statut_dossier] || { label: "Dossier non renseigné", className: "bg-slate-100 text-slate-600" };
              return (
                <article key={candidat.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-700">{(nom[0] || "C").toUpperCase()}</span>
                      <div className="min-w-0"><h3 className="truncate font-bold text-[#101B35]">{nom}</h3><p className="mt-1 text-xs text-slate-500">Dossier : {candidat.numero_dossier || "—"}</p></div>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${statut.className}`}>{statut.label}</span>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2"><span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">Permis {candidat.categorie_permis || "Non défini"}</span><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${dossier.className}`}>{dossier.label}</span></div>
                  <div className="mt-4 grid gap-2 border-t border-slate-100 pt-4 text-xs text-slate-600 sm:grid-cols-2">
                    <p className="flex min-w-0 items-center gap-2"><CalendarDays size={14} className="shrink-0 text-slate-400"/>Naissance : {dateFr(personne.date_naissance)}</p>
                    <p className="flex min-w-0 items-center gap-2"><Phone size={14} className="shrink-0 text-slate-400"/>{personne.telephone || "Téléphone non renseigné"}</p>
                    <p className="flex min-w-0 items-center gap-2 break-all sm:col-span-2"><Mail size={14} className="shrink-0 text-slate-400"/>{personne.email || "E-mail non renseigné"}</p>
                    <p className="flex min-w-0 items-start gap-2 sm:col-span-2"><MapPin size={14} className="mt-0.5 shrink-0 text-slate-400"/>{personne.adresse || "Adresse non renseignée"}</p>
                  </div>
                  <p className="mt-3 text-[11px] text-slate-400">Inscription : {dateFr(candidat.date_inscription)}</p>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
