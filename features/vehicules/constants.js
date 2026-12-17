export const VEHICULE_STATUSES = {
  disponible: {
    label: "Disponible",
    tone: "green",
  },
  en_maintenance: {
    label: "En maintenance",
    tone: "amber",
  },
  hors_service: {
    label: "Hors service",
    tone: "red",
  },
};

export const VEHICULE_STATUS_OPTIONS = Object.entries(VEHICULE_STATUSES).map(
  ([value, status]) => ({ value, label: status.label })
);

export const VEHICULE_ERRORS = {
  champs: "L'immatriculation, la marque, le modèle et l'année sont obligatoires.",
  annee: "L'année du véhicule est invalide.",
  statut: "Le statut sélectionné est invalide.",
  immatriculation: "Cette immatriculation est déjà enregistrée.",
  technique: "Une erreur technique est survenue. Réessaie.",
  introuvable: "Le véhicule demandé est introuvable.",
  modification: "Les informations du véhicule n'ont pas pu être modifiées.",
  suppression_utilise: "Ce véhicule est associé à des séances de conduite. Il ne peut pas être supprimé ; passe son statut à « Hors service ».",
  suppression: "Le véhicule n'a pas pu être supprimé.",
};

export const VEHICLE_YEAR_MIN = 1950;
