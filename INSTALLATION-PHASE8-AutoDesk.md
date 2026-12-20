# Installation — AutoDesk Phase 8

Cette version part de la dernière archive Phase 7 corrigée (invitations, activation, dashboards et examens collectifs). Elle ajoute la correction de la banque QCM, les sujets figés par examen, la confirmation des séances et la planification des cours théoriques.

## 1. Sauvegarder le projet

Avant de remplacer les fichiers, fais une copie de ton dossier AutoDesk actuel. Conserve impérativement ton fichier `.env.local` et tes identifiants Supabase. Ne partage pas ce fichier.

## 2. Exécuter la migration Supabase

1. Ouvre le projet Supabase utilisé par AutoDesk.
2. Va dans **SQL Editor**.
3. Ouvre le fichier `supabase/sql/phase8-questions-plannings-cours-theoriques.sql` de cette archive.
4. Copie tout son contenu dans une nouvelle requête et clique sur **Run**.
5. Vérifie la dernière requête : les colonnes `modification_options_actif`, `modification_bonnes_reponses_actif`, `enregistrer_question`, `lecture_cours_theoriques`, `creation_cours_theoriques`, `lecture_participants_cours` et `creation_participants_cours` doivent toutes afficher `true`.

**Ordre obligatoire :** cette migration suppose que les phases 4, 6 et 7 ainsi que le correctif de permissions `service_role` ont déjà été exécutés. Ne relance pas les anciennes migrations pour installer la Phase 8.

La migration ne supprime aucune question, réponse, tentative, séance de conduite, paiement, candidat ou moniteur. Elle ajoute des colonnes et deux tables de cours théoriques, remplace les anciens déclencheurs QCM incompatibles avec la séparation des bonnes réponses et fige les sujets d'examens existants à partir des données encore disponibles. Les résultats déjà calculés ne sont pas recalculés.

## 3. Remplacer les fichiers locaux

1. Décompresse `auto-desk-phase-8`.
2. Remplace les fichiers de ton ancien projet par ceux de cette version.
3. Garde ton `.env.local` actuel.
4. Ne copie jamais les clés Supabase dans un fichier public ni dans GitHub.

## 4. Démarrer en local

À la racine du projet, dans le terminal VS Code :

```powershell
npm install
npm run dev
```

Pour contrôler la compilation de production :

```powershell
npm run build
```

## 5. Tests recommandés

### Banque de questions

- Crée une question avec un énoncé, deux propositions au minimum et au moins une bonne réponse.
- Ajoute éventuellement une illustration JPEG, PNG ou WebP (5 Mo maximum).
- Clique sur **Publier la question** : elle doit apparaître directement dans la banque publiée.
- Modifie ensuite l'énoncé, les propositions ou la bonne réponse : la question doit rester publiée.
- Vérifie que les examens blancs ne proposent que les questions publiées et valides.

### Examens blancs

- Planifie un examen avec un code commun à plusieurs candidats actifs.
- Vérifie que les candidats inscrits peuvent saisir le code pendant la période autorisée.
- Chaque candidat doit disposer de sa propre tentative.
- Termine une tentative : le score et le résultat doivent apparaître immédiatement et être visibles dans l'historique.
- Modifie une question après planification : le sujet déjà planifié et les résultats des tentatives doivent rester inchangés.

### Séances de conduite et cours théoriques

- Programme une séance de conduite depuis l'espace Gérant.
- Connecte-toi avec le compte du moniteur affecté : son planning doit afficher la séance et permettre de confirmer « En cours », « Effectuée », « Candidat absent » ou « Annulée ». Une durée réelle est obligatoire pour le statut « Effectuée ».
- Programme un cours théorique collectif en sélectionnant un moniteur et plusieurs candidats actifs.
- Vérifie que le cours apparaît dans le planning du moniteur et de chaque candidat inscrit.
- Le moniteur peut mettre à jour le statut du cours après son heure de début.
- Vérifie les sections « À venir » et « Déjà effectuées / historique » dans les espaces Moniteur et Candidat.

## 6. Mettre à jour Vercel

Si l'application est déjà déployée :

```powershell
git add .
git commit -m "Phase 8 : QCM publication directe et cours theoriques"
git push
```

Vercel reconstruira le projet à partir du nouveau commit. Aucune nouvelle variable d'environnement ni configuration SMTP n'est nécessaire pour cette Phase 8. Vérifie que Vercel utilise toujours les variables Supabase existantes.

## 7. Limites des contrôles effectués avant livraison

Le code JavaScript/JSX/MJS a été vérifié par analyse syntaxique et les imports locaux ont été contrôlés. Le build Next.js et l'exécution réelle de la migration n'ont pas été réalisés dans cet environnement : ils doivent être vérifiés sur ton poste et sur le projet Supabase cible.
