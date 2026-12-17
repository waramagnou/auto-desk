import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  Mail,
  MapPin,
  Pencil,
  Phone,
  UserRound,
  BriefcaseBusiness,
  Hash,
  CheckCircle2,
} from "lucide-react";

import { requireGerant } from "@/features/moniteurs/server";
import { isUuid } from "@/lib/utils/validation";
import { formatLongDate } from "@/lib/utils/formatters";
import StatusBadge from "@/components/ui/StatusBadge";
import MoniteurDeleteButton from "@/features/moniteurs/components/MoniteurDeleteButton";
import { MONITEUR_ERRORS } from "@/features/moniteurs/constants";

function Information({ icon: Icon, label, value }) {
  return (
    <div className="flex gap-3 py-3">
      <div className="mt-0.5 text-slate-400"><Icon size={18} /></div>
      <div className="min-w-0">
        <p className="text-xs text-slate-400">{label}</p>
        <p className="mt-1 break-words text-sm font-medium text-[#101B35]">
          {value || "Non renseigné"}
        </p>
      </div>
    </div>
  );
}

export default async function MoniteurDetailPage({ params, searchParams }) {
  const { admin } = await requireGerant();
  const { id } = await params;
  const query = await searchParams;

  if (!isUuid(id)) notFound();

  const { data: moniteur, error } = await admin
    .from("moniteurs")
    .select(`
      id,
      personne_id,
      numero_matricule,
      date_embauche,
      specialite,
      personnes!fk_moniteurs_personne (
        nom,
        prenom,
        date_naissance,
        telephone,
        email,
        adresse
      )
    `)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Consultation moniteur :", error);
    throw new Error("Impossible de charger le dossier du moniteur.");
  }

  if (!moniteur) notFound();

  const [profileResult, sessionsResult] = await Promise.all([
    admin
      .from("profils")
      .select("id, actif")
      .eq("personne_id", moniteur.personne_id)
      .eq("role", "moniteur")
      .maybeSingle(),
    admin
      .from("seances_conduite")
      .select("id", { count: "exact", head: true })
      .eq("moniteur_id", moniteur.id),
  ]);

  if (profileResult.error) {
    console.error("Profil moniteur :", profileResult.error);
    throw new Error("Impossible de charger l'état du compte.");
  }

  if (sessionsResult.error) {
    console.error("Séances du moniteur :", sessionsResult.error);
    throw new Error("Impossible de charger l'historique des séances.");
  }

  const profile = profileResult.data;
  const personne = moniteur.personnes || {};
  const sessionsCount = sessionsResult.count || 0;
  const errorKey = typeof query?.erreur === "string" ? query.erreur : "";
  const errorMessage = MONITEUR_ERRORS[errorKey] || null;

  return (
    <div className="space-y-7">
      <section>
        <Link
          href="/gerant/moniteurs"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#1D4ED8]"
        >
          <ArrowLeft size={17} />
          Retour aux moniteurs
        </Link>

        <div className="mt-6 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#0F766E]">
              Dossier moniteur
            </p>
            <h1 className="mt-2 text-2xl font-bold text-[#101B35] sm:text-3xl">
              {personne.prenom} {personne.nom}
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Matricule : {moniteur.numero_matricule}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href={`/gerant/moniteurs/${id}/modifier`}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Pencil size={17} />
              Modifier
            </Link>
            <MoniteurDeleteButton moniteurId={id} />
          </div>
        </div>
      </section>

      {query?.updated === "1" && (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">
          <CheckCircle2 size={19} />
          Les informations du moniteur ont été mises à jour.
        </div>
      )}

      {errorMessage && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">État du compte</p>
          <div className="mt-3">
            {profile ? (
              <StatusBadge tone={profile.actif ? "green" : "red"}>
                {profile.actif ? "Compte actif" : "Compte désactivé"}
              </StatusBadge>
            ) : (
              <StatusBadge tone="slate">Sans compte associé</StatusBadge>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Séances attribuées</p>
          <p className="mt-3 text-2xl font-bold text-[#101B35]">
            {sessionsCount.toLocaleString("fr-FR")}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Date d'embauche</p>
          <p className="mt-3 text-base font-bold text-[#101B35]">
            {formatLongDate(moniteur.date_embauche)}
          </p>
        </div>
      </section>

      {sessionsCount > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm leading-6 text-amber-800">
          Ce moniteur possède {sessionsCount} séance(s) enregistrée(s). La suppression définitive est bloquée afin de préserver l'historique de conduite.
        </div>
      )}

      <section className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#1D4ED8]">
              <UserRound size={20} />
            </div>
            <h2 className="font-bold text-[#101B35]">Informations personnelles</h2>
          </div>
          <div className="divide-y divide-slate-100">
            <Information icon={UserRound} label="Nom complet" value={`${personne.prenom || ""} ${personne.nom || ""}`.trim()} />
            <Information icon={CalendarDays} label="Date de naissance" value={formatLongDate(personne.date_naissance)} />
            <Information icon={Phone} label="Téléphone" value={personne.telephone} />
            <Information icon={Mail} label="Adresse e-mail" value={personne.email} />
            <Information icon={MapPin} label="Adresse postale" value={personne.adresse} />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-[#0F766E]">
              <BriefcaseBusiness size={20} />
            </div>
            <h2 className="font-bold text-[#101B35]">Informations professionnelles</h2>
          </div>
          <div className="divide-y divide-slate-100">
            <Information icon={Hash} label="Matricule" value={moniteur.numero_matricule} />
            <Information icon={CalendarDays} label="Date d'embauche" value={formatLongDate(moniteur.date_embauche)} />
            <Information icon={BriefcaseBusiness} label="Spécialité" value={moniteur.specialite} />
          </div>
        </div>
      </section>
    </div>
  );
}
