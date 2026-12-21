import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireGerantPedagogie } from "@/features/pedagogie/server";
import { BUCKET_ILLUSTRATIONS_QUESTIONS } from "@/features/pedagogie/constants";
import { isUuid } from "@/lib/utils/validation";
import QuestionForm from "@/features/pedagogie/components/QuestionForm";
import PageHeading from "@/components/ui/PageHeading";

export const metadata = { title: "Modifier une question" };

export default async function ModifierQuestionPage({ params, searchParams }) {
  const { admin } = await requireGerantPedagogie();
  const { id } = await params;
  const query = await searchParams;
  if (!isUuid(id)) notFound();

  const [questionResult, optionsResult, correctesResult] = await Promise.all([
    admin.from("questions").select("id, enonce, explication, illustration_path, actif").eq("id", id).maybeSingle(),
    admin.from("options_reponse").select("id, texte, position, actif").eq("question_id", id).eq("actif", true).order("position", { ascending: true }),
    admin.from("reponses_correctes_questions").select("option_reponse_id").eq("question_id", id).eq("actif", true),
  ]);

  if (questionResult.error || optionsResult.error || correctesResult.error) {
    console.error("Chargement de la question à modifier :", questionResult.error || optionsResult.error || correctesResult.error);
    throw new Error("Impossible de charger les données de cette question.");
  }
  if (!questionResult.data) notFound();

  const bonnes = new Set((correctesResult.data || []).map((item) => item.option_reponse_id));
  const question = {
    ...questionResult.data,
    options: (optionsResult.data || []).map((option) => ({ texte: option.texte, correcte: bonnes.has(option.id) })),
  };
  const illustrationUrl = question.illustration_path
    ? admin.storage.from(BUCKET_ILLUSTRATIONS_QUESTIONS).getPublicUrl(question.illustration_path).data.publicUrl
    : null;
  const erreurs = Object.fromEntries(["champs", "image", "storage", "technique", "options", "correction", "publication"].map((key) => [key, query?.erreur === key]));

  return (
    <div className="space-y-7">
      <PageHeading eyebrow="Banque pédagogique" title="Modifier une question" description="Modifie à tout moment une question publiée. Les changements sont enregistrés et publiés immédiatement." backLink={<Link href="/gerant/pedagogie/questions" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-blue-700"><ArrowLeft size={16} />Retour à la banque</Link>} />
      <QuestionForm question={question} illustrationUrl={illustrationUrl} erreurs={erreurs} erreurCode={typeof query?.code === "string" ? query.code : null} causeErreur={typeof query?.cause === "string" ? query.cause : null} />
    </div>
  );
}
