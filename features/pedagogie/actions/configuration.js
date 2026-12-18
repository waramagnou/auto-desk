"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireGerantPedagogie } from "@/features/pedagogie/server";

export async function modifierConfigurationExamen(formData) {
  const { admin } = await requireGerantPedagogie();
  const nombreQuestions = Number(formData.get("nombreQuestions"));
  const dureeMinutes = Number(formData.get("dureeMinutes"));
  const seuilReussite = Number(formData.get("seuilReussite"));

  if (
    !Number.isInteger(nombreQuestions) || nombreQuestions < 1 || nombreQuestions > 500 ||
    !Number.isInteger(dureeMinutes) || dureeMinutes < 1 || dureeMinutes > 300 ||
    !Number.isFinite(seuilReussite) || seuilReussite < 0 || seuilReussite > 100
  ) {
    redirect("/gerant/pedagogie/examens?erreur=configuration");
  }

  const { error } = await admin
    .from("configuration_examens_blancs")
    .upsert({
      id: 1,
      nombre_questions: nombreQuestions,
      duree_minutes: dureeMinutes,
      seuil_reussite: seuilReussite,
      updated_at: new Date().toISOString(),
    }, { onConflict: "id" });

  if (error) {
    console.error("Modification de la configuration des examens :", error);
    redirect("/gerant/pedagogie/examens?erreur=technique");
  }

  revalidatePath("/gerant/pedagogie/examens");
  revalidatePath("/candidat/examens");
  redirect("/gerant/pedagogie/examens?enregistre=1");
}
