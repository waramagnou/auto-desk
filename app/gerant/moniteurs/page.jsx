import Link from "next/link";
import { Plus, Search, UserRound, Eye } from "lucide-react";
import { requireGerant } from "@/features/moniteurs/server";
import { formatDate } from "@/lib/utils/formatters";
import StatusBadge from "@/components/ui/StatusBadge";
import PageHeading from "@/components/ui/PageHeading";

export default async function MoniteursPage({ searchParams }) {
  const { admin } = await requireGerant();
  const params = await searchParams;

  const recherche = typeof params?.q === "string" ? params.q.trim() : "";
  const filtreCompte = typeof params?.compte === "string" ? params.compte : "";

  const { data: moniteurs, error } = await admin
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
        email,
        telephone
      )
    `)
    .order("numero_matricule", { ascending: true })
    .limit(500);

  if (error) {
    console.error("Chargement des moniteurs :", error);
    throw new Error("Impossible de charger les moniteurs. Vérifie les colonnes et les autorisations Supabase.");
  }

  const records = moniteurs || [];
  const personneIds = records.map((item) => item.personne_id);

  const { data: profiles, error: profilesError } = personneIds.length
    ? await admin
        .from("profils")
        .select("personne_id, actif")
        .eq("role", "moniteur")
        .in("personne_id", personneIds)
    : { data: [], error: null };

  if (profilesError) {
    console.error("Chargement des comptes moniteurs :", profilesError);
    throw new Error("Impossible de charger l'état des comptes moniteurs.");
  }

  const profilesByPerson = new Map(
    (profiles || []).map((profile) => [profile.personne_id, profile])
  );

  const query = recherche.toLocaleLowerCase("fr");

  const filtered = records
    .map((moniteur) => ({
      ...moniteur,
      profile: profilesByPerson.get(moniteur.personne_id) || null,
    }))
    .filter((moniteur) => {
      const personne = moniteur.personnes || {};
      const content = [
        moniteur.numero_matricule,
        moniteur.specialite,
        personne.nom,
        personne.prenom,
        personne.email,
        personne.telephone,
      ].filter(Boolean).join(" ").toLocaleLowerCase("fr");

      if (query && !content.includes(query)) return false;
      if (filtreCompte === "actif" && moniteur.profile?.actif !== true) return false;
      if (filtreCompte === "desactive" && moniteur.profile?.actif !== false) return false;
      if (filtreCompte === "sans_compte" && moniteur.profile !== null) return false;
      return true;
    });

  return (
    <div className="space-y-7">
      <PageHeading
        eyebrow="Administration"
        title="Gestion des moniteurs"
        description="Gérez les dossiers, les coordonnées et les accès des moniteurs de votre auto-école."
        action={
          <Link
            href="/gerant/moniteurs/nouveau"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            <Plus size={18} />
            Nouveau moniteur
          </Link>
        }
      />

      {params?.created === "1" && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">
          Le dossier du moniteur a été créé et son invitation a été envoyée.
        </div>
      )}

      {params?.deleted === "1" && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">
          Le dossier et le compte du moniteur ont été supprimés définitivement.
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-[#1D4ED8]">
            <UserRound size={23} />
          </div>
          <div>
            <p className="text-sm text-slate-500">Moniteurs trouvés</p>
            <p className="mt-1 text-2xl font-bold text-[#101B35]">
              {filtered.length.toLocaleString("fr-FR")}
            </p>
          </div>
        </div>
      </section>

      <form
        action="/gerant/moniteurs"
        method="GET"
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row"
      >
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            name="q"
            defaultValue={recherche}
            placeholder="Nom, prénom, e-mail, téléphone ou matricule..."
            className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100"
          />
        </div>
        <select
          name="compte"
          defaultValue={filtreCompte}
          className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#1D4ED8]"
        >
          <option value="">Tous les comptes</option>
          <option value="actif">Compte actif</option>
          <option value="desactive">Compte désactivé</option>
          <option value="sans_compte">Sans compte</option>
        </select>
        <button
          type="submit"
          className="rounded-xl bg-[#101B35] px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Rechercher
        </button>
      </form>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-5">
          <h2 className="font-bold text-[#101B35]">Liste des moniteurs</h2>
          <p className="mt-1 text-xs text-slate-400">
            Coordonnées professionnelles et état des comptes.
          </p>
        </div>

        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-50 text-slate-400">
              <UserRound size={25} />
            </div>
            <h3 className="mt-4 font-semibold text-[#101B35]">
              {recherche || filtreCompte ? "Aucun moniteur correspondant" : "Aucun moniteur enregistré"}
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              Enregistre le premier moniteur de ton auto-école.
            </p>
            {!recherche && !filtreCompte && (
              <Link
                href="/gerant/moniteurs/nouveau"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Plus size={17} />
                Enregistrer un moniteur
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left">
              <thead className="bg-slate-50">
                <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-4">Moniteur</th>
                  <th className="px-4 py-4">Matricule</th>
                  <th className="px-4 py-4">Spécialité</th>
                  <th className="px-4 py-4">Date d'embauche</th>
                  <th className="px-4 py-4">Compte</th>
                  <th className="px-5 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((moniteur) => {
                  const personne = moniteur.personnes || {};
                  return (
                    <tr key={moniteur.id} className="transition hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <p className="text-sm font-semibold text-[#101B35]">
                          {personne.prenom} {personne.nom}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          {personne.email || personne.telephone || "—"}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-sm font-medium text-slate-600">
                        {moniteur.numero_matricule}
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-600">
                        {moniteur.specialite || "—"}
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-500">
                        {formatDate(moniteur.date_embauche)}
                      </td>
                      <td className="px-4 py-4">
                        {moniteur.profile ? (
                          <StatusBadge tone={moniteur.profile.actif ? "green" : "red"}>
                            {moniteur.profile.actif ? "Actif" : "Désactivé"}
                          </StatusBadge>
                        ) : (
                          <StatusBadge tone="slate">Sans compte</StatusBadge>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Link
                          href={`/gerant/moniteurs/${moniteur.id}`}
                          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#1D4ED8] transition hover:bg-blue-50"
                        >
                          <Eye size={15} />
                          Consulter
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
