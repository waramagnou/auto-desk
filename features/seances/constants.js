export const SEANCE_STATUSES = {
  planifiee: { label: "Programmée", tone: "blue" },
  en_cours: { label: "En cours", tone: "amber" },
  terminee: { label: "Effectuée", tone: "green" },
  annulee: { label: "Annulée", tone: "red" },
  absence: { label: "Absence", tone: "orange" },
};

export const SEANCE_STATUS_OPTIONS = Object.entries(SEANCE_STATUSES).map(
  ([value, status]) => ({ value, label: status.label })
);

export const SEANCE_ERRORS = {
  champs: "Sélectionne un candidat, un moniteur et un véhicule, puis renseigne la date, l'heure et la durée.",
  date: "La date ou l'heure de la séance est invalide.",
  duree: "La durée prévue doit être comprise entre 15 minutes et 8 heures.",
  candidat: "Le candidat sélectionné n'est pas disponible pour une nouvelle séance.",
  moniteur: "Le moniteur sélectionné est introuvable ou désactivé.",
  vehicule: "Le véhicule sélectionné n'est pas disponible.",
  conflit: "Ce créneau chevauche une autre séance du candidat, du moniteur ou du véhicule. Choisis un autre horaire ou une autre ressource.",
  introuvable: "La séance demandée est introuvable.",
  etat: "Cette séance ne peut plus être modifiée dans son état actuel.",
  suivi: "Vérifie le statut et la durée réellement effectuée. Une séance effectuée doit avoir une durée réelle positive.",
  modification: "La séance n'a pas pu être modifiée.",
  annulation: "La séance n'a pas pu être annulée.",
  technique: "Une erreur technique est survenue. Consulte le terminal pour plus de détails.",
};

export const SEANCE_DUREE_MIN = 15;
export const SEANCE_DUREE_MAX = 480;
