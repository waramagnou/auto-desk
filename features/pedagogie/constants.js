export const BUCKET_ILLUSTRATIONS_QUESTIONS = "illustrations-questions";
export const TAILLE_MAX_IMAGE = 5 * 1024 * 1024;
export const TYPES_IMAGE_AUTORISES = ["image/jpeg", "image/png", "image/webp"];

export const STATUTS_EXAMEN = {
  en_cours: { libelle: "En cours", style: "bg-blue-50 text-blue-700" },
  terminee: { libelle: "Terminé", style: "bg-emerald-50 text-emerald-700" },
  expiree: { libelle: "Temps écoulé", style: "bg-amber-50 text-amber-800" },
  abandonnee: { libelle: "Abandonné", style: "bg-slate-100 text-slate-600" },
};

export function melangerTableau(elements) {
  const copie = [...elements];
  for (let index = copie.length - 1; index > 0; index -= 1) {
    const cible = Math.floor(Math.random() * (index + 1));
    [copie[index], copie[cible]] = [copie[cible], copie[index]];
  }
  return copie;
}
