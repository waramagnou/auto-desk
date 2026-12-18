# AutoDesk — Phase 6 : examens par code et espaces autonomes

Cette archive repart de la Phase 5 et applique les corrections demandées : suppression des catégories de questions, examens blancs par code d'accès, aperçu des espaces candidat/moniteur et gestion du mot de passe depuis chaque espace.

L'archive ne contient pas `.env.local`, `.git`, `node_modules` ni `.next`. **Conserve ton fichier `.env.local` actuel.**

## 1. Avant de commencer

1. Fais une copie de sauvegarde de ton projet local actuel.
2. Décompresse l'archive Phase 6.
3. Remplace les fichiers du projet local par ceux de l'archive.
4. Conserve `.env.local` et vérifie que `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` et `APP_URL` correspondent au même projet Supabase.
5. Dans un terminal ouvert à la racine du projet, lance :

```powershell
npm install
npm run lint
npm run build
npm run dev
```

L'application locale est accessible sur `http://localhost:3000`.

Pour que les invitations par e-mail aboutissent au bon écran, vérifie dans Supabase → Authentication → URL Configuration que `http://localhost:3000/auth/confirm` figure parmi les URL de redirection autorisées. En production, ajoute aussi l’URL correspondante de ton domaine.

## 2. Migration Supabase obligatoire

Dans le même projet Supabase que celui de `.env.local` :

1. Ouvre Supabase Dashboard → SQL Editor.
2. Crée une nouvelle requête.
3. Ouvre `supabase/sql/phase6-sans-categories-examens-par-code.sql`.
4. Copie le script **intégralement** et clique sur Run.
5. Vérifie les résultats affichés à la fin et confirme que la configuration existe avec `id = 1`.

**N'exécute pas l'ancien script `phase5-examens-blancs-dashboard.sql`.** L'erreur de syntaxe venait de l'apostrophe dans `d'arrêt`, mais la migration Phase 6 remplace aussi cette ancienne conception : elle supprime les catégories comme tu l'as demandé et configure les examens par code.

### Prérequis

Le script Phase 6 attend les tables administratives et pédagogiques créées dans les phases précédentes : `profils`, `candidats`, `moniteurs`, `vehicules`, `seances_conduite`, `paiements`, `questions`, `options_reponse`, `reponses_correctes_questions`, `tentatives_examens_blancs`, `questions_tentatives_examens_blancs` et `reponses_examens_blancs`. Le bucket Storage public `illustrations-questions` doit également exister.

### Ce que la migration retire

Elle supprime `categories_questions` ainsi que les colonnes `categorie_id` éventuellement présentes dans `questions` et `questions_tentatives_examens_blancs`. **Les énoncés, propositions, bonnes réponses, illustrations, résultats, séances, paiements et dossiers ne sont pas supprimés.** Si des catégories personnalisées ont déjà été saisies, leurs noms et associations sont supprimés.

La migration limite aussi la gestion des questions, des bonnes réponses et des illustrations au rôle `gerant`. Les moniteurs gardent leur espace de consultation et leur planning, sans accès à la banque de questions.

## 3. Fonctionnement du Gérant

Dans **Pédagogie → Banque de questions**, le Gérant peut créer une question sans choisir de catégorie :

- saisir l'énoncé et, facultativement, une explication ;
- ajouter de 2 à 20 propositions ;
- sélectionner une ou plusieurs bonnes réponses ;
- ajouter une illustration depuis son ordinateur (JPEG, PNG ou WebP, 5 Mo maximum) ;
- enregistrer en brouillon ou publier la question.

Une question déjà utilisée dans un examen est protégée contre les modifications afin de préserver l'historique. Il faut créer une nouvelle question pour remplacer une question d'examen.

Dans **Pédagogie → Examens blancs**, le Gérant configure le nombre de questions, la durée et le seuil de réussite, puis planifie une épreuve pour un candidat avec une date/heure d'ouverture et d'expiration. AutoDesk génère alors un code unique de huit caractères. Le Gérant communique ce code au candidat concerné. Chaque code est personnel et ne peut servir qu'à une seule tentative.

Les valeurs de départ sont 20 questions, 30 minutes et un seuil de 80 %. Elles sont modifiables et ne représentent pas un barème officiel.

## 4. Fonctionnement du Candidat

Le Candidat accède à son espace réel après la création de son compte par le Gérant, la réception et la validation de l'invitation e-mail via `/auth/confirm`, puis la définition de son mot de passe sur `/definir-mot-de-passe`. Il peut ensuite :

- consulter ses informations personnelles ;
- consulter son planning de conduite et son solde restant ;
- saisir le code personnel remis par le Gérant pour démarrer un examen pendant la période autorisée ;
- répondre aux questions avec une ou plusieurs propositions ;
- naviguer entre les questions et suivre le temps restant ;
- terminer l'épreuve ou la laisser se soumettre automatiquement à expiration ;
- consulter son score, ses bonnes réponses, ses réponses incorrectes, les questions sans réponse et son historique.

La correction est stricte : une question est juste uniquement lorsque la sélection du candidat correspond exactement à l'ensemble des bonnes propositions. Les bonnes réponses et les explications ne sont jamais envoyées au navigateur du candidat.

Le candidat peut modifier son mot de passe depuis **Mon espace → Mot de passe**.

## 5. Fonctionnement du Moniteur

Le Moniteur possède un espace séparé, auquel il accède après validation de l'invitation e-mail via `/auth/confirm` et définition de son mot de passe sur `/definir-mot-de-passe`. Son tableau de bord présente son planning, les candidats affectés, les séances programmées et les heures de conduite réellement enregistrées. Il peut également consulter l'intégralité de son planning et modifier son mot de passe depuis son espace.

## 6. Aperçus directs sans compte

Pour vérifier rapidement le visuel sans disposer de plusieurs adresses e-mail, ouvre directement :

- `http://localhost:3000/demo/candidat`
- `http://localhost:3000/demo/moniteur`

Ces aperçus sont indépendants des comptes et n'affichent aucune donnée réelle. Ils présentent uniquement la structure des interfaces et sont en lecture seule. Ils ne remplacent pas les véritables espaces protégés (`/candidat` et `/moniteur`) et n'affichent aucune donnée de ta base Supabase.

## 7. Tableau de bord du Gérant

Le tableau de bord affiche les cinq indicateurs du cahier des charges : nombre total de candidats inscrits, moniteurs enregistrés, véhicules disponibles, séances programmées et situation globale des paiements (coût total des formations, total encaissé et solde restant). La vue SQL est créée par la migration Phase 6.

## 8. Tests conseillés

1. Vérifie que les six tables pédagogiques et le bucket Storage sont déjà présents avant d'exécuter la migration.
2. Exécute la migration Phase 6 en entier et vérifie qu'elle se termine sans erreur.
3. Connecte-toi en Gérant ; crée une question sans catégorie, avec trois propositions et une seule bonne réponse.
4. Crée une deuxième question avec quatre propositions et deux bonnes réponses.
5. Ajoute une illustration à une question et vérifie son aperçu dans le formulaire.
6. Publie ces questions et confirme qu'une question incomplète ne peut pas être publiée.
7. Configure un examen court, par exemple 2 questions et 2 minutes, puis planifie-le pour un candidat.
8. Note le code généré ; connecte-toi au véritable compte candidat et saisis ce code pendant sa période de validité.
9. Vérifie les choix uniques et multiples, la sauvegarde, le chronomètre, la soumission et l'absence de correction détaillée visible.
10. Vérifie l'historique candidat, le planning moniteur et le tableau de bord Gérant.
11. Ouvre `/demo/candidat` et `/demo/moniteur` pour inspecter les interfaces sans créer de compte.
12. Teste la modification du mot de passe depuis les espaces réel candidat et moniteur.

## 9. En cas d'erreur

Conserve le message complet du SQL Editor ou du terminal, avec le nom de la page et l'action réalisée. Ne relance pas les anciennes migrations Phase 5. Si une migration échoue, vérifie le message et l'état des tables avant toute nouvelle exécution.
