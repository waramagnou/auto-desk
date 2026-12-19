"use client";

import { useMemo, useState } from "react";
import { CheckSquare, Search, Users } from "lucide-react";

export default function CandidatMultiSelect({ candidats = [] }) {
  const [recherche, setRecherche] = useState("");
  const [selection, setSelection] = useState([]);

  const candidatsFiltres = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase("fr");
    if (!terme) return candidats;
    return candidats.filter((candidat) =>
      `${candidat.nomComplet} ${candidat.numeroDossier || ""}`
        .toLocaleLowerCase("fr")
        .includes(terme)
    );
  }, [candidats, recherche]);

  const idsVisibles = candidatsFiltres.map((candidat) => candidat.id);
  const tousVisiblesSelectionnes =
    idsVisibles.length > 0 && idsVisibles.every((id) => selection.includes(id));

  function basculerCandidat(id) {
    setSelection((courante) =>
      courante.includes(id)
        ? courante.filter((item) => item !== id)
        : [...courante, id]
    );
  }

  function basculerTousLesVisibles() {
    setSelection((courante) => {
      if (tousVisiblesSelectionnes) {
        return courante.filter((id) => !idsVisibles.includes(id));
      }
      return [...new Set([...courante, ...idsVisibles])];
    });
  }

  return (
    <div className="sm:col-span-2">
      {selection.map((id) => (
        <input key={id} type="hidden" name="candidatIds" value={id} />
      ))}

      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-sm font-semibold text-[#101B35]">Candidats participants</span>
          <p className="mt-1 text-xs text-slate-500">
            Seuls les candidats en formation avec un compte actif sont proposés.
          </p>
        </div>
        <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
          {selection.length} sélectionné(s)
        </span>
      </div>

      <label className="relative block">
        <Search
          size={17}
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          type="search"
          value={recherche}
          onChange={(event) => setRecherche(event.target.value)}
          placeholder="Rechercher un candidat ou un numéro de dossier"
          className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
      </label>

      <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-3">
          <p className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <Users size={15} /> {candidatsFiltres.length} candidat(s) affiché(s)
          </p>
          <button
            type="button"
            onClick={basculerTousLesVisibles}
            disabled={candidatsFiltres.length === 0}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 disabled:opacity-40"
          >
            <CheckSquare size={14} />
            {tousVisiblesSelectionnes ? "Désélectionner" : "Tout sélectionner"}
          </button>
        </div>

        <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
          {candidatsFiltres.length === 0 ? (
            <p className="px-4 py-7 text-center text-sm text-slate-500">
              {candidats.length === 0
                ? "Aucun candidat actif avec un compte utilisateur actif."
                : "Aucun candidat ne correspond à cette recherche."}
            </p>
          ) : (
            candidatsFiltres.map((candidat) => {
              const checked = selection.includes(candidat.id);
              return (
                <label
                  key={candidat.id}
                  className={`flex cursor-pointer items-center gap-3 px-4 py-3 transition hover:bg-slate-50 ${checked ? "bg-blue-50/60" : "bg-white"}`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => basculerCandidat(candidat.id)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-[#101B35]">
                      {candidat.nomComplet}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-400">
                      Dossier : {candidat.numeroDossier || "Non attribué"}
                    </span>
                  </span>
                </label>
              );
            })
          )}
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-400">
        Chaque candidat sélectionné utilisera le même code, mais passera sa propre tentative.
      </p>
    </div>
  );
}
