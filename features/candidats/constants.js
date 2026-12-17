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
