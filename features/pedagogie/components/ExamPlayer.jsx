"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Clock3, Flag, LoaderCircle, Save } from "lucide-react";
import { finaliserExamen, sauvegarderReponseExamen } from "@/features/pedagogie/actions/examens";

function formaterTemps(secondes) {
  const valeur = Math.max(0, Number(secondes) || 0);
  const minutes = Math.floor(valeur / 60);
  const reste = valeur % 60;
  return `${String(minutes).padStart(2, "0")}:${String(reste).padStart(2, "0")}`;
}

export default function ExamPlayer({ tentative, questions, reponsesInitiales, secondesRestantes }) {
  const router = useRouter();
  const [indexActif, setIndexActif] = useState(0);
  const [reponses, setReponses] = useState(reponsesInitiales || {});
  const [secondes, setSecondes] = useState(Math.max(0, secondesRestantes));
  const [enregistrement, setEnregistrement] = useState(false);
  const [finalisation, setFinalisation] = useState(false);
  const [erreur, setErreur] = useState("");
  const [confirmerFin, setConfirmerFin] = useState(false);
  const fileSauvegarde = useRef(Promise.resolve());
  const finalisationLancee = useRef(false);
  const compteurSauvegarde = useRef(0);

  const question = questions[indexActif];
  const repondu = questions.filter((item) => (reponses[item.id] || []).length > 0).length;
  const tempsCritique = secondes <= 60;

  const terminer = useCallback(async () => {
    if (finalisationLancee.current) return;
    finalisationLancee.current = true;
    setFinalisation(true);
    setErreur("");

    try {
      await fileSauvegarde.current.catch(() => null);
      const resultat = await finaliserExamen(tentative.id);
      if (!resultat?.success) {
        setErreur(resultat?.message || "La clôture de l'examen a échoué. Réessaie.");
        finalisationLancee.current = false;
        setFinalisation(false);
        return;
      }
      router.replace(`/candidat/examens/${tentative.id}/resultat`);
      router.refresh();
    } catch (error) {
      console.error("Finalisation de l'examen :", error);
      setErreur("Impossible de clôturer l'examen pour le moment. Vérifie ta connexion puis réessaie.");
      finalisationLancee.current = false;
      setFinalisation(false);
    }
  }, [router, tentative.id]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setSecondes((valeur) => Math.max(0, valeur - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (secondes === 0 && !finalisationLancee.current) {
      terminer();
    }
  }, [secondes, terminer]);

  function changerChoix(optionId) {
    if (!question || finalisation || secondes <= 0) return;
    const precedents = reponses[question.id] || [];
    const prochains = precedents.includes(optionId)
      ? precedents.filter((id) => id !== optionId)
      : [...precedents, optionId];
    setReponses((valeurs) => ({ ...valeurs, [question.id]: prochains }));
    setErreur("");

    compteurSauvegarde.current += 1;
    setEnregistrement(true);
    const numeroOperation = compteurSauvegarde.current;
    fileSauvegarde.current = fileSauvegarde.current
      .catch(() => null)
      .then(async () => {
          const resultat = await sauvegarderReponseExamen({
          tentativeId: tentative.id,
          questionId: question.id,
          optionIds: prochains,
        });
        if (!resultat?.success) {
          if (resultat?.expired) {
            // Laisser la file de sauvegarde se terminer avant de déclencher
            // l'effet de finalisation (qui attend lui-même cette file).
            setSecondes(0);
          } else {
            setErreur(resultat?.message || "La réponse n'a pas pu être sauvegardée.");
          }
        }
      })
      .catch((error) => {
        console.error("Sauvegarde d'une réponse :", error);
        setErreur("La connexion a été interrompue. Vérifie ton réseau avant de terminer l'examen.");
      })
      .finally(() => {
        if (numeroOperation === compteurSauvegarde.current) setEnregistrement(false);
      });
  }

  const questionTerminee = (item) => (reponses[item.id] || []).length > 0;

  return (
    <div className="space-y-5">
      <header className="sticky top-0 z-20 -mx-4 border-b border-slate-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="mx-auto flex max-w-[1500px] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400">Examen blanc</p><p className="mt-1 text-sm font-semibold text-[#101B35]">Question {indexActif + 1} sur {questions.length}</p></div>
          <div className="flex flex-wrap items-center gap-3 sm:gap-5"><div className="min-w-28"><div className="flex justify-between text-[10px] font-semibold text-slate-400"><span>Progression</span><span>{Math.round((repondu / Math.max(questions.length, 1)) * 100)} %</span></div><div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-teal-600 transition-all" style={{ width: `${(repondu / Math.max(questions.length, 1)) * 100}%` }} /></div></div><div className={`flex items-center gap-2 rounded-xl px-3 py-2 ${tempsCritique ? "bg-red-50 text-red-700" : "bg-slate-100 text-[#101B35]"}`}><Clock3 size={17} /><span className="font-mono text-base font-bold tabular-nums">{formaterTemps(secondes)}</span></div><button type="button" onClick={() => setConfirmerFin(true)} disabled={finalisation} className="inline-flex items-center gap-2 rounded-xl bg-[#101B35] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"><Flag size={15} />Terminer</button></div>
        </div>
      </header>

      {erreur && <div role="alert" className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between"><p className="flex items-start gap-2"><AlertCircle size={17} className="mt-0.5 shrink-0" />{erreur}</p>{secondes === 0 && !finalisation && <button type="button" onClick={terminer} className="shrink-0 rounded-lg bg-red-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-red-800">Réessayer la clôture</button>}</div>}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_280px]">
        <main className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2"><span className="rounded-full bg-blue-50 px-3 py-1.5 text-[11px] font-semibold text-blue-700">Code de la route</span><span className="text-xs text-slate-400">Question {indexActif + 1}</span></div>
          <h1 className="mt-5 text-lg font-bold leading-8 text-[#101B35] sm:text-xl">{question?.enonce}</h1>
          {question?.illustrationUrl && <div className="relative mt-5 flex min-h-44 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-3"><Image src={question.illustrationUrl} alt="Illustration associée à la question" width={1100} height={700} unoptimized className="max-h-[420px] w-auto max-w-full object-contain" /></div>}
          <p className="mt-6 text-sm font-semibold text-slate-600">Sélectionne la ou les propositions que tu estimes correctes.</p>
          <div className="mt-4 space-y-3">{(question?.options || []).map((option, index) => {
            const selectionnee = (reponses[question.id] || []).includes(option.id);
            return <label key={option.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${selectionnee ? "border-blue-300 bg-blue-50/70 ring-1 ring-blue-100" : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"}`}><input type="checkbox" checked={selectionnee} onChange={() => changerChoix(option.id)} disabled={finalisation || secondes <= 0} className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500" /><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-500">{String.fromCharCode(65 + index)}</span><span className="flex-1 text-sm leading-6 text-slate-700">{option.texte}</span>{selectionnee && <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-blue-700" />}</label>;
          })}</div>
          <div className="mt-7 flex flex-col-reverse justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center"><button type="button" onClick={() => setIndexActif((valeur) => Math.max(0, valeur - 1))} disabled={indexActif === 0 || finalisation} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ArrowLeft size={16} />Précédente</button><div className="flex items-center justify-between gap-3"><span className="inline-flex items-center gap-1.5 text-xs text-slate-400">{enregistrement ? <><LoaderCircle size={14} className="animate-spin" />Enregistrement…</> : <><Save size={14} />Réponses sauvegardées</>}</span><button type="button" onClick={() => setIndexActif((valeur) => Math.min(questions.length - 1, valeur + 1))} disabled={indexActif >= questions.length - 1 || finalisation} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40">Suivante<ArrowRight size={16} /></button></div></div>
        </main>

        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:sticky xl:top-28"><div className="flex items-center justify-between"><h2 className="font-bold text-[#101B35]">Navigation</h2><span className="text-xs text-slate-400">{repondu}/{questions.length} répondues</span></div><div className="mt-4 grid grid-cols-5 gap-2">{questions.map((item, index) => { const active = index === indexActif; const done = questionTerminee(item); return <button type="button" key={item.id} onClick={() => setIndexActif(index)} disabled={finalisation} aria-label={`Aller à la question ${index + 1}`} aria-current={active ? "step" : undefined} className={`flex h-10 items-center justify-center rounded-lg text-xs font-bold transition ${active ? "bg-[#1D4ED8] text-white ring-2 ring-blue-200" : done ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}>{index + 1}</button>; })}</div><div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-500"><p className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-blue-600" />Question affichée</p><p className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />Réponse enregistrée</p><p className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-slate-300" />Sans réponse</p></div><div className="mt-5 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">Les questions sans réponse seront comptabilisées comme incorrectes à la fin du temps imparti.</div></aside>
      </div>

      {finalisation && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"><div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl"><LoaderCircle className="mx-auto animate-spin text-blue-700" size={30} /><h2 className="mt-4 font-bold text-[#101B35]">Clôture de l'examen</h2><p className="mt-2 text-sm leading-6 text-slate-500">Tes réponses sont en cours de correction. Ton résultat va s'afficher.</p></div></div>}

      {confirmerFin && !finalisation && <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/50 p-4"><div role="dialog" aria-modal="true" aria-labelledby="confirm-exam-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><h2 id="confirm-exam-title" className="text-lg font-bold text-[#101B35]">Terminer l'examen ?</h2><p className="mt-2 text-sm leading-6 text-slate-500">Tu as répondu à {repondu} question(s) sur {questions.length}. Les questions restantes seront comptées sans réponse. Cette action est définitive.</p><div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" onClick={() => setConfirmerFin(false)} className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50">Continuer l'examen</button><button type="button" onClick={() => { setConfirmerFin(false); terminer(); }} className="rounded-xl bg-[#1D4ED8] px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700">Confirmer et terminer</button></div></div></div>}
    </div>
  );
}
