"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireGerantPedagogie } from "@/features/pedagogie/server";
import { slugifier } from "@/features/pedagogie/constants";
import { isUuid } from "@/lib/utils/validation";

export async function enregistrerCategorie(formData) {
  const { admin } = await requireGerantPedagogie();
  const id = String(formData.get("id") || "");
  const nom = String(formData.get("nom") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const slug = slugifier(nom);

  if (!nom || nom.length > 120 || !slug) {
    redirect("/gerant/pedagogie/categories?erreur=champs");
  }

  const payload = { nom, slug, description: description || null };
  const result = id
    ? await admin.from("categories_questions").update(payload).eq("id", id)
    : await admin.from("categories_questions").insert({ ...payload, actif: true });

  if (result.error) {
    console.error("Enregistrement de catégorie :", result.error);
    redirect(`/gerant/pedagogie/categories?erreur=${result.error.code === "23505" ? "doublon" : "technique"}`);
  }

  revalidatePath("/gerant/pedagogie/categories");
  revalidatePath("/gerant/pedagogie/questions");
  redirect("/gerant/pedagogie/categories?enregistre=1");
}

export async function changerEtatCategorie(formData) {
  const { admin } = await requireGerantPedagogie();
  const id = String(formData.get("id") || "");
  const actif = String(formData.get("actif") || "") === "true";

  if (!isUuid(id)) redirect("/gerant/pedagogie/categories?erreur=identifiant");

  const { error } = await admin
    .from("categories_questions")
    .update({ actif })
    .eq("id", id);

  if (error) {
    console.error("Changement d'état de catégorie :", error);
    redirect("/gerant/pedagogie/categories?erreur=technique");
  }

  revalidatePath("/gerant/pedagogie/categories");
  revalidatePath("/gerant/pedagogie/questions");
  redirect("/gerant/pedagogie/categories?etat=1");
}
