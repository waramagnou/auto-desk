import Link from "next/link";
import { ArrowUpRight, BookOpenCheck, CalendarDays, ClipboardCheck, CreditCard, History, UserRound } from "lucide-react";
import { requireCandidatPedagogie } from "@/features/pedagogie/server";
import { entrerCodeExamen } from "@/features/pedagogie/actions/examens";
import { formatCurrency, formatNumber } from "@/lib/utils/formatters";

export const metadata = { title: "Mon espace candidat" };

function dateEtHeure(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Lome", dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default async function CandidatDashboardPage({ searchParams }) {
  const { admin, candidat, profile } = await requireCandidatPedagogie();
  const params = await searchParams;
  const maintenant = new Date().toISOString();
  const [personneResult, paiementsResult, seancesResult, derniereTentativeResult, tentativesCompteResult] = await Promise.all([
    admin.from("personnes").select("nom, prenom, email, telephone, adresse, date_naissance").eq("id", profile.personne_id).maybeSingle(),
    admin.from("paiements").select("montant").eq("candidat_id", candidat.id),
    admin.from("seances_conduite")
      .select("id, moniteur_id, vehicule_id, date_heure_debut, duree_prevue_minutes, statut")
      .eq("candidat_id", candidat.id)
      .eq("statut", "planifiee")
      .gte("date_heure_debut", maintenant)
      .order("date_heure_debut", { ascending: true })
      .limit(5),
    admin.from("tentatives_examens_blancs")
      .select("id, score_pourcentage, debut, statut")
      .eq("candidat_id", candidat.id)
      .neq("statut", "en_cours")
      .order("debut", { ascending: false })
      .limit(1),
    admin.from("tentatives_examens_blancs")
      .select("id", { count: "exact", head: true })
      .eq("candidat_id", candidat.id)
      .neq("statut", "en_cours"),
  ]);

  for (const result of [personneResult, paiementsResult, seancesResult, derniereTentativeResult, tentativesCompteResult]) {
    if (result.error) console.error("Données du tableau de bord candidat :", result.error);
  }

  const paiements = paiementsResult.data || [];
  const totalVerse = paiements.reduce((total, paiement) => total + Number(paiement.montant || 0), 0);
  const coutTotal = Number(candidat.cout_total_formation || 0);
  const solde = Math.max(0, coutTotal - totalVerse);
  const personne = personneResult.data || {};
  const prochaineSeances = seancesResult.data || [];
  const prochaineMoniteurIds = [...new Set(prochaineSeances.map((item) => item.moniteur_id).filter(Boolean))];
  const vehiculeIds = [...new Set(prochaineSeances.map((item) => item.vehicule_id).filter(Boolean))];
  const [moniteursResult, vehiculesResult] = await Promise.all([
    prochaineMoniteurIds.length ? admin.from("moniteurs").select("id, personne_id, numero_matricule").in("id", prochaineMoniteurIds) : Promise.resolve({ data: [], error: null }),
    vehiculeIds.length ? admin.from("vehicules").select("id, immatriculation").in("id", vehiculeIds) : Promise.resolve({ data: [], error: null }),
  ]);
  const personneIds = [...new Set((moniteursResult.data || []).map((item) => item.personne_id).filter(Boolean))];
  const moniteurPersonnesResult = personneIds.length ? await admin.from("personnes").select("id, nom, prenom").in("id", personneIds) : { data: [], error: null };
  const moniteurPersonnes = new Map((moniteurPersonnesResult.data || []).map((item) => [item.id, item]));
  const moniteurs = new Map((moniteursResult.data || []).map((item) => [item.id, { ...item, personne: moniteurPersonnes.get(item.personne_id) }]));
  const vehicules = new Map((vehiculesResult.data || []).map((item) => [item.id, item]));

  const derniereTentative = derniereTentativeResult.data?.[0] || null;
  const nombreExamens = tentativesCompteResult.count ?? 0;
  const aujourdhui = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Lome", dateStyle: "long" }).format(new Date());
  const progressionPaiement = coutTotal > 0 ? Math.min(100, Math.round((totalVerse / coutTotal) * 100)) : 0;

  return (
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0F766E]">Espace candidat</p><h1 className="mt-2 text-2xl font-bold tracking-tight text-[#101B35] sm:text-3xl">Bonjour {personne.prenom || "et bienvenue"}</h1><p className="mt-2 text-sm leading-6 text-slate-500">Retrouve tes informations personnelles, tes séances de conduite et ton suivi pédagogique.</p><p className="mt-2 text-xs font-medium text-slate-400">Dossier : {candidat.numero_dossier || "—"}</p></div><p className="text-sm font-medium capitalize text-slate-500">{aujourdhui}</p></section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-500">Examens réalisés</p><ClipboardCheck className="text-blue-700" size={21} /></div><p className="mt-4 text-3xl font-bold text-[#101B35]">{formatNumber(nombreExamens)}</p><p className="mt-1 text-xs text-slate-400">Tes examens blancs terminés.</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-500">Prochaines séances</p><CalendarDays className="text-teal-700" size={21} /></div><p className="mt-4 text-3xl font-bold text-[#101B35]">{formatNumber(prochaineSeances.length)}</p><p className="mt-1 text-xs text-slate-400">Séances planifiées à venir.</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-500">Dernier score</p><BookOpenCheck className="text-violet-700" size={21} /></div><p className="mt-4 text-3xl font-bold text-[#101B35]">{derniereTentative?.score_pourcentage == null ? "—" : `${Number(derniereTentative.score_pourcentage).toLocaleString("fr-FR")} %`}</p><p className="mt-1 text-xs text-slate-400">Résultat de ta dernière épreuve.</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-500">Solde restant</p><CreditCard className="text-amber-700" size={21} /></div><p className="mt-4 text-2xl font-bold text-[#101B35]">{formatCurrency(solde)}</p><p className="mt-1 text-xs text-slate-400">Montant restant à régler.</p></article>
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-[#101B35] px-6 py-7 text-white sm:px-8"><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-300">Accès aux examens blancs</p><h2 className="mt-2 text-2xl font-bold">Entre le code communiqué par ton auto-école.</h2><p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">Le Gérant planifie ton examen et te communique un code personnel. Saisis-le ici pour démarrer l'épreuve pendant la période autorisée.</p></div>
          <div className="p-6 sm:p-8">
            {params?.erreur && <p role="alert" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Le code n'a pas pu être utilisé. Consulte la rubrique Examens blancs pour connaître le détail.</p>}
            <form action={entrerCodeExamen} className="flex flex-col gap-3 sm:flex-row sm:items-end"><label className="block flex-1"><span className="text-sm font-semibold text-[#101B35]">Code d'accès personnel</span><input name="codeAcces" required minLength={8} maxLength={8} autoCapitalize="characters" placeholder="Ex. : A7K9M2QX" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3.5 font-mono text-lg font-bold uppercase tracking-[0.18em] outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></label><button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-blue-700">Accéder à l'examen <ArrowUpRight size={17} /></button></form>
            <p className="mt-3 text-xs text-slate-400">Le chronomètre démarre à l'ouverture. Une épreuve ne peut être passée qu'une seule fois avec le même code.</p>
          </div>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><UserRound size={20} /></span><h2 className="font-bold text-[#101B35]">Mes informations</h2></div><dl className="mt-5 space-y-3 text-sm"><div><dt className="text-xs text-slate-400">Nom complet</dt><dd className="mt-1 font-semibold text-[#101B35]">{`${personne.prenom || ""} ${personne.nom || ""}`.trim() || "—"}</dd></div><div><dt className="text-xs text-slate-400">E-mail</dt><dd className="mt-1 break-all font-medium text-slate-700">{personne.email || "—"}</dd></div><div><dt className="text-xs text-slate-400">Téléphone</dt><dd className="mt-1 font-medium text-slate-700">{personne.telephone || "—"}</dd></div><div><dt className="text-xs text-slate-400">Date de naissance</dt><dd className="mt-1 font-medium text-slate-700">{personne.date_naissance ? new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", dateStyle: "long" }).format(new Date(`${personne.date_naissance}T00:00:00Z`)) : "—"}</dd></div><div><dt className="text-xs text-slate-400">Adresse</dt><dd className="mt-1 font-medium text-slate-700">{personne.adresse || "—"}</dd></div></dl><Link href="/candidat/securite" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900">Gérer mon mot de passe <ArrowUpRight size={15} /></Link></article>
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-center justify-between gap-3"><div><h2 className="font-bold text-[#101B35]">Planning de conduite</h2><p className="mt-1 text-xs text-slate-400">Tes prochaines séances.</p></div><Link href="/candidat/planning" className="text-sm font-semibold text-blue-700 hover:text-blue-900">Voir tout <ArrowUpRight size={14} className="inline" /></Link></div>{prochaineSeances.length === 0 ? <p className="mt-5 rounded-xl bg-slate-50 px-4 py-5 text-sm text-slate-500">Aucune séance de conduite programmée pour le moment.</p> : <div className="mt-4 divide-y divide-slate-100">{prochaineSeances.map((seance) => { const moniteur = moniteurs.get(seance.moniteur_id); const vehicule = vehicules.get(seance.vehicule_id); const nomMoniteur = moniteur?.personne ? `${moniteur.personne.prenom || ""} ${moniteur.personne.nom || ""}`.trim() : "Moniteur"; return <div key={seance.id} className="py-3"><p className="text-sm font-semibold text-[#101B35]">{dateEtHeure(seance.date_heure_debut)}</p><p className="mt-1 text-xs text-slate-500">{seance.duree_prevue_minutes} min · {nomMoniteur} · {vehicule?.immatriculation || "Véhicule à confirmer"}</p></div>; })}</div>}</article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-center justify-between gap-3"><div><h2 className="font-bold text-[#101B35]">Ma situation financière</h2><p className="mt-1 text-xs text-slate-400">Suivi de tes versements.</p></div><CreditCard className="text-emerald-700" size={21} /></div><div className="mt-5 grid grid-cols-2 gap-3"><div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Coût total</p><p className="mt-2 text-lg font-bold text-[#101B35]">{formatCurrency(coutTotal)}</p></div><div className="rounded-xl bg-emerald-50 p-4"><p className="text-xs text-emerald-800">Total versé</p><p className="mt-2 text-lg font-bold text-emerald-900">{formatCurrency(totalVerse)}</p></div></div><div className="mt-4"><div className="flex justify-between text-xs"><span className="font-semibold text-slate-600">Progression du paiement</span><strong className="text-[#101B35]">{progressionPaiement} %</strong></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-600" style={{ width: `${progressionPaiement}%` }} /></div></div><p className="mt-4 text-sm text-slate-600">Solde restant : <strong className="text-[#101B35]">{formatCurrency(solde)}</strong></p></article>
      </section>

      <section className="grid gap-4 md:grid-cols-2"><Link href="/candidat/examens/historique" className="group flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><History size={22} /></span><span className="min-w-0 flex-1"><span className="block font-bold text-[#101B35]">Mes résultats et ma progression</span><span className="mt-1 block text-sm leading-5 text-slate-500">Consulte l'historique et compare les scores de tes examens blancs.</span></span><ArrowUpRight className="text-slate-400 transition group-hover:text-blue-700" size={18} /></Link><Link href="/candidat/examens" className="group flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><BookOpenCheck size={22} /></span><span className="min-w-0 flex-1"><span className="block font-bold text-[#101B35]">Examens blancs</span><span className="mt-1 block text-sm leading-5 text-slate-500">Accède à la page dédiée pour saisir ton code.</span></span><ArrowUpRight className="text-slate-400 transition group-hover:text-blue-700" size={18} /></Link></section>
    </div>
  );
}
