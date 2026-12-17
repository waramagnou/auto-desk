"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireGerantVehicules } from "@/features/vehicules/server";
import { isUuid } from "@/lib/utils/validation";

export async function supprimerVehicule(formData) {
  const { admin } = await requireGerantVehicules();
  const vehiculeId = String(formData.get("vehiculeId") || "");

  if (!isUuid(vehiculeId)) redirect("/gerant/vehicules");

  const { data: vehicule, error: vehiculeError } = await admin
    .from("vehicules")
    .select("id")
    .eq("id", vehiculeId)
    .maybeSingle();

  if (vehiculeError || !vehicule) {
    console.error("Véhicule introuvable :", vehiculeError);
    redirect("/gerant/vehicules");
  }

  const { count, error: sessionsError } = await admin
    .from("seances_conduite")
    .select("id", { count: "exact", head: true })
    .eq("vehicule_id", vehiculeId);

  if (sessionsError) {
    console.error("Vérification des séances du véhicule :", sessionsError);
    redirect(`/gerant/vehicules/${vehiculeId}?erreur=technique`);
  }

  if ((count || 0) > 0) {
    redirect(`/gerant/vehicules/${vehiculeId}?erreur=suppression_utilise`);
  }

  const { error: deleteError } = await admin
    .from("vehicules")
    .delete()
    .eq("id", vehiculeId);

  if (deleteError) {
    console.error("Suppression du véhicule :", deleteError);
    redirect(`/gerant/vehicules/${vehiculeId}?erreur=suppression`);
  }

  revalidatePath("/gerant/vehicules");
  redirect("/gerant/vehicules?deleted=1");
}
