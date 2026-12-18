# AutoDesk — Phase 5 : examens blancs et tableau de bord

Cette archive reprend la Phase 4 validée et ajoute le module de préparation au code de la route sous forme d'examens blancs chronométrés. Elle améliore également le tableau de bord du Gérant.

L'archive ne contient pas `.env.local`, `.git`, `node_modules` ni `.next`. **Conserve ton fichier `.env.local` actuel.**

## 1. Installation locale

1. Fais une copie de sauvegarde de ton dossier AutoDesk actuel.
2. Décompresse l'archive Phase 5.
3. Remplace les fichiers de ton projet par ceux de cette archive.
4. Ne remplace pas `.env.local`, `.git` ou `node_modules`.
5. Le fichier `next.config.mjs` configure déjà la limite des Server Actions à 6 Mo pour permettre le téléversement des illustrations de 5 Mo (avec la marge nécessaire à la requête). Ne retire pas ce réglage.
6. À la racine du projet, exécute :

```powershell
npm install
npm run lint
npm run build
npm run dev
```

## 2. Migration Supabase obligatoire

Dans le **même projet Supabase** que celui indiqué par `NEXT_PUBLIC_SUPABASE_URL` dans ton `.env.local` :

1. Ouvre **SQL Editor**.
2. Crée une nouvelle requête.
3. Ouvre `supabase/sql/phase5-examens-blancs-dashboard.sql`.
4. Copie le script intégral, puis clique sur **Run**.
5. Vérifie les deux résultats affichés à la fin : une ligne de configuration avec `id = 1`, puis quatre valeurs booléennes `true` pour les privilèges de `service_role`.

### Prérequis

Le script Phase 5 suppose que les tables suivantes ont déjà été créées par les scripts SQL pédagogiques précédents :

- `categories_questions`
- `questions`
- `options_reponse`
- `reponses_correctes_questions`
- `tentatives_examens_blancs`
- `questions_tentatives_examens_blancs`
- `reponses_examens_blancs`

Le bucket public `illustrations-questions` doit aussi déjà exister. Tu as indiqué qu'il a été créé et vérifié lors des étapes précédentes. La Phase 5 ne le recrée pas.

Le script est **additif** : il complète les tables existantes, ajoute les paramètres, la sauvegarde serveur des réponses et la vue du tableau de bord. Il ne supprime aucune question, option, tentative ou réponse.

## 3. Paramètres initiaux de l'examen

La migration insère une configuration de départ :

| Paramètre | Valeur initiale |
|---|---:|
| Nombre de questions | 20 |
| Durée | 30 minutes |
| Seuil de réussite | 80 % |

Ces chiffres sont **provisoires** et ne représentent pas un barème officiel. Le Gérant peut les modifier dans **Pédagogie → Examens blancs** selon le programme effectivement retenu par l'auto-école.

## 4. Fonctionnalités du Gérant

### Catégories

- Afficher, ajouter, modifier, activer et désactiver les catégories.
- Les six catégories initiales sont ajoutées par la migration si elles n'existent pas déjà : Signalisation routière ; Priorités et intersections ; Règles de circulation ; Sécurité routière ; Stationnement et arrêt ; Comportement du conducteur.

### Banque de questions

- Créer, modifier et publier une question.
- Définir plusieurs propositions de réponse (2 à 20).
- Sélectionner une ou plusieurs propositions comme bonnes réponses.
- Ajouter une illustration facultative depuis l'appareil (JPEG, PNG ou WebP, 5 Mo maximum).
- Une question ne peut être publiée que si elle possède au moins deux propositions et au moins une bonne réponse.
- Une question déjà utilisée dans un examen est verrouillée contre la modification afin de préserver les résultats historiques. Pour la corriger, crée une nouvelle question.
- Un candidat ne peut conserver qu’un seul examen en cours ; une contrainte PostgreSQL évite la création de deux tentatives simultanées.

### Examens blancs

- Régler le nombre de questions, la durée et le seuil de réussite.
- Consulter les dernières tentatives et leurs scores.

## 5. Fonctionnalités du candidat

- Ouvrir un examen blanc composé de questions tirées au sort.
- Voir les illustrations lorsqu'il y en a.
- Cocher les propositions et naviguer entre les questions.
- Consulter le temps restant et l'état des réponses.
- Terminer manuellement ou laisser le temps s'écouler.
- Consulter immédiatement le résultat, les nombres de bonnes réponses, de réponses incorrectes et de questions sans réponse, ainsi que le score par catégorie.
- Consulter l'historique de ses examens.

**Règle de correction :** une question est correcte uniquement si le candidat a sélectionné exactement l'ensemble des bonnes propositions. Il n'y a pas de demi-point. Toutes les propositions sont présentées sous forme de cases à cocher ; le candidat ne connaît pas le nombre de réponses correctes. Les bonnes réponses et les explications ne sont jamais envoyées au navigateur du candidat. La date limite est également vérifiée côté PostgreSQL.

## 6. Nouveau tableau de bord du Gérant

Le tableau de bord affiche les cinq indicateurs demandés :

1. Nombre total de candidats inscrits.
2. Nombre de moniteurs enregistrés.
3. Nombre de véhicules disponibles.
4. Nombre de séances programmées.
5. Situation globale des paiements : coût total des formations, total encaissé et solde restant.

## 7. Tests conseillés

1. Créer une catégorie et une question de test avec trois propositions et une seule bonne réponse.
2. Créer une deuxième question avec quatre propositions et deux bonnes réponses.
3. Ajouter une illustration à l'une des questions puis vérifier son affichage dans un examen.
4. Tenter de publier une question incomplète : la publication doit être refusée.
5. Configurer temporairement un petit examen (par exemple 2 questions et 2 minutes) avec un seuil adapté à ton test.
6. Se connecter avec un compte candidat, démarrer un examen, sélectionner et modifier des réponses, naviguer entre les questions, puis terminer.
7. Vérifier le bilan et le résultat par catégorie. Le candidat ne doit voir aucune bonne réponse ni explication.
8. Refaire un examen sans répondre à une question pour vérifier le compteur « sans réponse ».
9. Tester l'expiration du chronomètre.
10. Vérifier que l'historique du candidat conserve les tentatives précédentes.
11. Vérifier le tableau de bord du Gérant : les quatre compteurs et les trois montants financiers doivent correspondre aux données réelles.
12. Essayer d'éditer une question déjà utilisée dans un examen : l'application doit refuser la modification.

Pour les tests rapides, tu peux restaurer ensuite les valeurs normales de configuration dans l'espace Gérant.

## 8. En cas d'erreur

- Si les pages de pédagogie indiquent que la configuration est absente, vérifie que la migration Phase 5 a été exécutée intégralement.
- Si l'ajout d'image échoue, vérifie le nom exact du bucket `illustrations-questions` et les clés Supabase locales.
- Si une question ne peut pas être modifiée, vérifie si elle a déjà été affectée à une tentative d'examen. C'est une protection volontaire de l'historique.
- Conserve le message d'erreur complet du terminal ou de Supabase pour diagnostiquer le problème.
