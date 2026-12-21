"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireGerantPaiements } from "@/features/paiements/server";
import { isUuid, isValidIsoDate } from "@/lib/utils/validation";

export async function enregistrerPaiement(formData) {
  const { admin, userId } = await requireGerantPaiements();
  const candidatId = String(formData.get("candidatId") || "");
  if (!isUuid(candidatId)) redirect("/gerant/paiements");

  const detailUrl = `/gerant/paiements/${candidatId}`;
  const montantBrut = String(formData.get("montant") || "").trim().replace(",", ".");
  const montant = Number(montantBrut);
  const datePaiement = String(formData.get("datePaiement") || "");
  const referencePaiement = String(formData.get("referencePaiement") || "").trim();
  const observations = String(formData.get("observations") || "").trim();

  if (!Number.isSafeInteger(montant) || montant <= 0 || !/^\d+$/.test(montantBrut)) {
    redirect(`${detailUrl}?erreur=montant`);
  }
  if (!datePaiement || !isValidIsoDate(datePaiement)) redirect(`${detailUrl}?erreur=date`);
  if (referencePaiement.length > 100 || observations.length > 2000) redirect(`${detailUrl}?erreur=technique`);

  const dateAujourdhui = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lome", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
  if (datePaiement > dateAujourdhui) redirect(`${detailUrl}?erreur=date`);

  const { data: candidat, error: candidatError } = await admin
    .from("candidats")
    .select("id, cout_total_formation")
    .eq("id", candidatId)
    .maybeSingle();

  if (candidatError || !candidat) redirect("/gerant/paiements?erreur=candidat");

  const { data: paiements, error: paiementsError } = await admin
    .from("paiements")
    .select("montant")
    .eq("candidat_id", candidatId);

  if (paiementsError) {
    console.error("Calcul du solde avant paiement :", paiementsError);
    redirect(`${detailUrl}?erreur=technique`);
  }

  const totalPaye = (paiements || []).reduce(
    (total, paiement) => total + Number(paiement.montant || 0),
    0
  );
  const solde = Number(candidat.cout_total_formation || 0) - totalPaye;

  if (montant > solde + 0.000001) redirect(`${detailUrl}?erreur=solde`);

  // L'écran recueille une date (sans heure) ; midi UTC évite les décalages
  // de jour dans les fuseaux horaires habituels, dont Africa/Lome.
  const { data: paiementCree, error } = await admin
    .from("paiements")
    .insert({
      candidat_id: candidatId,
      montant,
      date_paiement: `${datePaiement}T12:00:00.000Z`,
      reference_paiement: referencePaiement || null,
      observations: observations || null,
      enregistre_par: userId,
    })
    .select("id")
    .single();

  if (error || !paiementCree?.id) {
    console.error("Enregistrement du paiement :", error);
    if (error?.code === "23514") redirect(`${detailUrl}?erreur=solde`);
    redirect(`${detailUrl}?erreur=technique`);
  }

  revalidatePath("/gerant/paiements");
  revalidatePath(detailUrl);
  revalidatePath("/gerant/candidats");
  revalidatePath(`/gerant/candidats/${candidatId}`);
  redirect(`${detailUrl}/recu/${paiementCree.id}`);
}
