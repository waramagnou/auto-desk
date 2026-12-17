export const MONITEUR_ERRORS = {
  champs: "Le nom, le prénom et l'adresse e-mail sont obligatoires.",
  email: "L'adresse e-mail est invalide ou déjà utilisée.",
  invitation: "L'invitation n'a pas pu être envoyée. Vérifie la configuration e-mail de Supabase.",
  creation: "Une erreur est survenue pendant la création du dossier.",
  date: "La date renseignée est invalide.",
  technique: "Une erreur technique est survenue. Réessaie.",
  introuvable: "Le dossier du moniteur est introuvable.",
  modification: "Les informations du moniteur n'ont pas pu être modifiées.",
  compte: "Le compte utilisateur associé au moniteur est introuvable.",
  email_auth: "L'adresse e-mail du compte n'a pas pu être modifiée.",
  verification_suppression: "Impossible de vérifier les séances du moniteur.",
  suppression_historique: "Ce moniteur possède déjà des séances de conduite. La suppression définitive est bloquée pour préserver l'historique.",
  suppression_compte: "Le compte d'authentification n'a pas pu être supprimé.",
  suppression_dossier: "Le dossier du moniteur n'a pas pu être supprimé.",
  suppression_personne: "La fiche personnelle n'a pas pu être supprimée. Une vérification est nécessaire.",
};

export const MONITEUR_FIELDS = [
  "nom",
  "prenom",
  "email",
  "telephone",
  "adresse",
  "date_naissance",
  "date_embauche",
  "specialite",
];
