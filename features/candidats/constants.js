export const CANDIDAT_STATUS_PRESENTATION = {
  en_attente: {
    label: "En attente",
    className: "bg-amber-50 text-amber-700",
  },
  actif: {
    label: "Actif",
    className: "bg-emerald-50 text-emerald-700",
  },
  suspendu: {
    label: "Suspendu",
    className: "bg-orange-50 text-orange-700",
  },
  formation_terminee: {
    label: "Formation terminée",
    className: "bg-blue-50 text-blue-700",
  },
  abandonne: {
    label: "Abandonné",
    className: "bg-slate-100 text-slate-600",
  },
};

export const CANDIDAT_STATUS_OPTIONS = Object.entries(
  CANDIDAT_STATUS_PRESENTATION
).map(([value, status]) => ({
  value,
  label: status.label,
}));


export const CATEGORIE_PERMIS_OPTIONS = [
  { value: "A1", label: "A1 — Cyclomoteurs et vélomoteurs jusqu'à 50 cm³" },
  { value: "A2", label: "A2 — Motocyclettes de 50 à 125 cm³" },
  { value: "A3", label: "A3 — Motocyclettes de plus de 125 cm³" },
  { value: "B", label: "B — Véhicules légers et utilitaires jusqu'à 3 500 kg" },
  { value: "C", label: "C — Véhicules de transport de marchandises de plus de 3 500 kg" },
  { value: "D", label: "D — Véhicules de transport de personnes" },
  { value: "E", label: "E — Véhicules avec remorque ou semi-remorque de plus de 750 kg" },
  { value: "F", label: "F — Véhicules spéciaux, agricoles et engins de travaux publics" },
];

export const STATUT_DOSSIER_OPTIONS = [
  { value: "incomplet", label: "Incomplet" },
  { value: "complet", label: "Complet" },
];

export const STATUT_DOSSIER_PRESENTATION = {
  complet: { label: "Dossier complet", className: "bg-emerald-50 text-emerald-700" },
  incomplet: { label: "Dossier incomplet", className: "bg-amber-50 text-amber-700" },
};
