"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, Plus, Trash2, UploadCloud, X } from "lucide-react";
import { enregistrerQuestion } from "@/features/pedagogie/actions/questions";

const inputClass = "mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#101B35] outline-none transition placeholder:text-slate-400 focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100";

export default function QuestionForm({
  question = null,
  illustrationUrl = null,
  erreurs = {},
  erreurCode = null,
  causeErreur = null,
}) {
  const [options, setOptions] = useState(
    question?.options?.length
      ? question.options.map((option) => ({ texte: option.texte, correcte: option.correcte }))
      : [{ texte: "", correcte: false }, { texte: "", correcte: false }]
  );
  const [fichier, setFichier] = useState(null);
  const [supprimerImage, setSupprimerImage] = useState(false);
  const [apercuLocal, setApercuLocal] = useState(null);
  const inputImageRef = useRef(null);
  const apercu = apercuLocal || (!supprimerImage ? illustrationUrl : null);

  useEffect(() => () => {
    if (apercuLocal) URL.revokeObjectURL(apercuLocal);
  }, [apercuLocal]);

  function mettreAJourOption(index, valeurs) {
    setOptions((precedentes) => precedentes.map((option, i) => i === index ? { ...option, ...valeurs } : option));
  }

  function ajouterOption() {
    setOptions((precedentes) => precedentes.length >= 20 ? precedentes : [...precedentes, { texte: "", correcte: false }]);
  }

  function retirerOption(index) {
    setOptions((precedentes) => precedentes.filter((_, i) => i !== index));
  }

  function choisirImage(event) {
    const selection = event.target.files?.[0] || null;
    setFichier(selection);
    setApercuLocal(selection ? URL.createObjectURL(selection) : null);
    if (selection) setSupprimerImage(false);
  }

  const nombreCorrectes = options.filter((option) => option.correcte).length;

  return (
    <form action={enregistrerQuestion} className="space-y-6">
      <input type="hidden" name="id" value={question?.id || ""} />
      {/* Champs répétés : un texte et un état de correction par option. */}
      {options.map((option, index) => (
        <span key={`option-hidden-${index}`} className="hidden">
          <input type="hidden" name="optionTexte" value={option.texte} readOnly />
          <input type="hidden" name="optionCorrecte" value={option.correcte ? "true" : "false"} readOnly />
        </span>
      ))}
      <input type="hidden" name="retirerIllustration" value={supprimerImage ? "true" : "false"} readOnly />

      {erreurs.champs && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{causeErreur === "bonne_reponse" ? "Coche au moins une bonne réponse." : causeErreur === "texte" ? "Chaque proposition doit contenir un texte (1 000 caractères maximum)." : causeErreur === "nombre" ? "Une question doit contenir entre 2 et 20 propositions." : causeErreur === "correspondance" ? "Les propositions reçues ne correspondent pas. Recharge le formulaire et réessaie." : causeErreur === "options_sql" ? "Supabase a refusé les propositions. Consulte le message SQL dans le terminal du serveur." : "Renseigne l'énoncé, ajoute au moins deux propositions et indique au moins une bonne réponse."}</p>}
      {erreurs.image && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">Image non valide. Formats acceptés : JPEG, PNG ou WebP, avec une taille maximale de 5 Mo.</p>}
      {erreurs.storage && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">Le téléversement de l'image a échoué. Vérifie le bucket « illustrations-questions » dans Supabase.</p>}
      {erreurs.publication && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">La publication SQL a échoué{erreurCode ? ` (code ${erreurCode})` : ""}. La cause détaillée est maintenant enregistrée dans le terminal du serveur. Vérifie la migration Phase 9 et transmets le journal complet si le problème persiste.</p>}
      {(erreurs.technique || erreurs.options || erreurs.correction) && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">Une erreur est survenue pendant l'enregistrement. Vérifie les informations et consulte les journaux du serveur si le problème persiste.</p>}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-5 flex items-start gap-3 border-b border-slate-100 pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><ImagePlus size={20} /></div>
          <div><h2 className="font-bold text-[#101B35]">Énoncé de la question</h2><p className="mt-1 text-xs text-slate-500">Ajoute la question telle qu'elle doit apparaître au candidat.</p></div>
        </div>

        <div className="grid gap-5">
          <label className="block"><span className="text-sm font-semibold text-[#101B35]">Énoncé <span className="text-red-500">*</span></span><textarea name="enonce" rows={4} required maxLength={8000} defaultValue={question?.enonce || ""} placeholder="Ex. : Que signifie ce panneau de signalisation ?" className={inputClass} /></label>
          <label className="block"><span className="text-sm font-semibold text-[#101B35]">Explication (facultative)</span><textarea name="explication" rows={3} defaultValue={question?.explication || ""} placeholder="Explication réservée à la banque de questions et au travail de l'administrateur." className={inputClass} /><span className="mt-2 block text-xs text-slate-400">Cette explication n'est jamais affichée au candidat après un examen blanc.</span></label>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-5 flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          <div><h2 className="font-bold text-[#101B35]">Propositions de réponse</h2><p className="mt-1 text-xs text-slate-500">Coche chaque proposition qui constitue une bonne réponse.</p></div>
          <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">{nombreCorrectes} bonne(s) réponse(s) sélectionnée(s)</span>
        </div>

        <div className="space-y-3">
          {options.map((option, index) => (
            <div key={index} className={`rounded-xl border p-3 transition sm:p-4 ${option.correcte ? "border-emerald-200 bg-emerald-50/50" : "border-slate-200 bg-slate-50/70"}`}>
              <div className="flex items-start gap-3">
                <span className="mt-3 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-xs font-bold text-slate-500 shadow-sm">{String.fromCharCode(65 + index)}</span>
                <div className="min-w-0 flex-1">
                  <label className="block"><span className="sr-only">Texte de la proposition {index + 1}</span><input type="text" value={option.texte} onChange={(event) => mettreAJourOption(index, { texte: event.target.value })} placeholder={`Texte de la proposition ${String.fromCharCode(65 + index)}`} maxLength={1000} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></label>
                  <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-600"><input type="checkbox" checked={option.correcte} onChange={(event) => mettreAJourOption(index, { correcte: event.target.checked })} className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500" />Bonne réponse</label>
                </div>
                <button type="button" onClick={() => retirerOption(index)} disabled={options.length <= 2} aria-label={`Supprimer la proposition ${index + 1}`} className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30"><Trash2 size={17} /></button>
              </div>
            </div>
          ))}
        </div>
        <button type="button" onClick={ajouterOption} disabled={options.length >= 20} className="mt-4 inline-flex items-center gap-2 rounded-xl border border-dashed border-blue-300 px-4 py-3 text-sm font-semibold text-blue-700 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"><Plus size={17} />{options.length >= 20 ? "Maximum de 20 propositions atteint" : "Ajouter une proposition"}</button>
        <p className="mt-3 text-xs leading-5 text-slate-400">Le candidat verra les propositions sous forme de cases à cocher. Il ne saura pas à l'avance si la question comporte une ou plusieurs bonnes réponses.</p>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-5 flex items-start gap-3 border-b border-slate-100 pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><UploadCloud size={20} /></div>
          <div><h2 className="font-bold text-[#101B35]">Illustration (facultative)</h2><p className="mt-1 text-xs text-slate-500">Téléverse une image de panneau, de situation ou de circulation.</p></div>
        </div>

        <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 px-5 py-7 text-center transition hover:border-blue-300 hover:bg-blue-50/40">
          <UploadCloud className="mx-auto text-slate-400" size={27} />
          <span className="mt-3 block text-sm font-semibold text-[#101B35]">Choisir une image sur ton appareil</span>
          <span className="mt-1 block text-xs text-slate-400">JPEG, PNG ou WebP · 5 Mo maximum</span>
          <input ref={inputImageRef} type="file" name="illustration" accept="image/jpeg,image/png,image/webp" onChange={choisirImage} className="sr-only" />
        </label>
        {fichier && <p className="mt-2 flex items-center gap-2 text-xs text-slate-500"><span className="truncate">{fichier.name}</span><button type="button" onClick={() => { setFichier(null); setApercuLocal(null); if (inputImageRef.current) inputImageRef.current.value = ""; }} className="rounded p-1 text-slate-400 hover:text-red-600" aria-label="Retirer le nouveau fichier"><X size={15} /></button></p>}
        {apercu && <div className="mt-4 rounded-xl border border-slate-200 p-3"><p className="mb-2 text-xs font-semibold text-slate-500">Aperçu de l'illustration</p><div className="relative flex min-h-40 items-center justify-center overflow-hidden rounded-lg bg-slate-50"><Image src={apercu} alt="Aperçu de l'illustration de la question" width={900} height={600} unoptimized className="max-h-72 w-auto max-w-full object-contain" /></div></div>}
        {illustrationUrl && !fichier && <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-red-600"><input type="checkbox" checked={supprimerImage} onChange={(event) => setSupprimerImage(event.target.checked)} className="h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500" />Retirer l'illustration actuelle</label>}
      </section>

      <section className="flex flex-col-reverse gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:justify-end sm:p-6">
        <a href="/gerant/pedagogie/questions" className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50">Annuler</a>
        <button type="submit" className="inline-flex items-center justify-center rounded-xl bg-[#1D4ED8] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700">{question ? "Enregistrer et publier les modifications" : "Publier la question"}</button>
      </section>
    </form>
  );
}
