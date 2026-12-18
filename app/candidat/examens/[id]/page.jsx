import { notFound, redirect } from "next/navigation";
import { obtenirExamenPourCandidat, finaliserExamen } from "@/features/pedagogie/actions/examens";
import ExamPlayer from "@/features/pedagogie/components/ExamPlayer";
import { isUuid } from "@/lib/utils/validation";

export const metadata = { title: "Examen blanc en cours" };

export default async function ExamenEnCoursPage({ params }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const examen = await obtenirExamenPourCandidat(id);
  if (!examen) notFound();
  if (examen.tentative.statut !== "en_cours") redirect(`/candidat/examens/${id}/resultat`);

  const echeance = new Date(examen.tentative.debut).getTime() + Number(examen.tentative.duree_autorisee_secondes) * 1000;
  const secondesRestantes = Math.max(0, Math.floor((echeance - Date.now()) / 1000));
  if (secondesRestantes <= 0) {
    const resultat = await finaliserExamen(id);
    if (resultat?.success) redirect(`/candidat/examens/${id}/resultat`);
    throw new Error(resultat?.message || "Impossible de clôturer automatiquement cet examen expiré.");
  }

  if (!examen.questions.length) notFound();

  return <ExamPlayer tentative={examen.tentative} questions={examen.questions} reponsesInitiales={examen.reponses} secondesRestantes={secondesRestantes} />;
}
