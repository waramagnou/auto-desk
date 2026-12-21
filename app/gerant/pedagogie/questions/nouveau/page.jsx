import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireGerantPedagogie } from "@/features/pedagogie/server";
import QuestionForm from "@/features/pedagogie/components/QuestionForm";
import PageHeading from "@/components/ui/PageHeading";

export const metadata = { title: "Nouvelle question" };

export default async function NouvelleQuestionPage({ searchParams }) {
  await requireGerantPedagogie();
  const query = await searchParams;
  const erreurs = Object.fromEntries(
    ["champs", "image", "storage", "technique", "options", "correction", "publication"].map((key) => [key, query?.erreur === key])
  );

  return (
    <div className="space-y-7">
      <PageHeading
        eyebrow="Banque pédagogique"
        title="Créer une question"
        description="Rédige l'énoncé, ajoute les propositions et définis une ou plusieurs bonnes réponses. Aucune catégorie n'est nécessaire."
        backLink={<Link href="/gerant/pedagogie/questions" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-blue-700"><ArrowLeft size={16} />Retour à la banque</Link>}
      />
      <QuestionForm erreurs={erreurs} erreurCode={typeof query?.code === "string" ? query.code : null} causeErreur={typeof query?.cause === "string" ? query.cause : null} />
    </div>
  );
}
