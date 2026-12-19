# AutoDesk — Phase 7 : invitations, espaces de travail et examens collectifs

Cette version corrige le parcours d'activation des comptes, réorganise les tableaux de bord candidat et moniteur, ajoute un menu latéral rétractable et permet de planifier un même examen blanc pour plusieurs candidats avec un code commun.

## 1. Remplacer les fichiers du projet

1. Fais une sauvegarde de ton projet AutoDesk actuel.
2. Décompresse l'archive Phase 7.
3. Remplace les fichiers du projet local par ceux de cette archive.
4. Conserve ton fichier `.env.local` actuel et vérifie que les variables pointent vers le même projet Supabase :

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
APP_URL=http://localhost:3000
```

5. À la racine du projet, lance :

```powershell
npm install
npm run lint
npm run build
npm run dev
```

L'application sera disponible sur `http://localhost:3000`.

## 2. Migration SQL Phase 7 — obligatoire

La Phase 7 ajoute la gestion des participants aux examens collectifs. Elle doit être exécutée après la Phase 6 et après le correctif SQL `42501` qui a déjà été appliqué.

1. Ouvre Supabase Dashboard → SQL Editor.
2. Crée une nouvelle requête.
3. Ouvre `supabase/sql/phase7-invitations-examens-collectifs.sql` dans cette archive.
4. Copie le script intégralement, puis clique sur **Run**.
5. Vérifie le premier résultat : les colonnes `lecture_programmes`, `creation_programmes`, `lecture_participants`, `creation_participants`, `lecture_questions_programme`, `creation_questions_programme`, `lecture_tentatives`, `creation_tentatives` et `modification_tentatives` doivent toutes afficher `true`.

Cette migration conserve les anciens examens individuels : elle copie leurs candidats dans la nouvelle table de participants, sans supprimer les programmes, tentatives ou résultats. Il n'est pas nécessaire de relancer les scripts Phase 5 ou Phase 6.

## 3. Activation du compte par invitation

Le fonctionnement attendu est désormais le suivant :

1. Le Gérant crée le dossier d'un candidat ou d'un moniteur avec son adresse e-mail.
2. Supabase envoie l'invitation à cette adresse.
3. La personne ouvre le lien ; `/auth/confirm` valide le jeton d'invitation.
4. La personne définit et confirme son mot de passe sur `/definir-mot-de-passe`. Les deux champs disposent d'un bouton en forme d'œil pour afficher/masquer leur contenu.
5. AutoDesk conserve la session et appelle `/auth/apres-activation`. Cette route vérifie le compte et le rôle depuis la table `profils`, puis redirige directement :
   - rôle `candidat` → `/candidat` ;
   - rôle `moniteur` → `/moniteur` ;
   - rôle `gerant` → `/gerant`.

Le candidat ou moniteur n'a donc pas à saisir une deuxième fois son e-mail et son mot de passe après avoir défini son mot de passe initial.

### Configuration obligatoire du modèle d'e-mail Supabase « Invite user »

**Cette étape est indispensable.** Le modèle Supabase par défaut utilise `{{ .ConfirmationURL }}`. Après validation, Supabase renvoie alors les jetons dans le fragment de l'URL (`#access_token=...`). Un fragment n'est pas envoyé au serveur HTTP : la route Next.js `/auth/confirm` ne peut donc pas le lire et ne peut pas créer la session serveur. Pour AutoDesk et `@supabase/ssr`, le modèle doit transmettre `{{ .TokenHash }}` directement à la route serveur.

Dans Supabase Dashboard → **Authentication → Email Templates → Invite user** :

1. Ouvre le modèle **Invite user** (et non « Confirm signup »).
2. Remplace le contenu du modèle par le contenu du fichier `supabase/email-templates/invite-user.html` inclus dans cette archive.
3. Enregistre le modèle.

Le lien important du modèle est : 

```html
<a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=invite">
  Activer mon compte
</a>
```

Le code d'AutoDesk transmet déjà à Supabase `redirectTo = APP_URL + /auth/confirm`. Le modèle ci-dessus ajoute le jeton d'invitation haché à cette URL.

Dans Supabase → Authentication → **URL Configuration** :

- ajoute `http://localhost:3000/auth/confirm` à **Redirect URLs** ;
- si tu utilises une autre adresse locale, ajoute aussi son URL de callback exacte ;
- en production, ajoute `https://ton-domaine/auth/confirm` ;
- vérifie que `APP_URL` dans `.env.local` correspond au domaine utilisé, sans barre oblique finale.

Après avoir modifié le modèle, crée un **nouveau candidat de test** ou demande au Gérant de renvoyer une invitation. Un ancien lien qui a déjà été cliqué ou expiré ne doit pas servir au test.

Aucune requête SQL supplémentaire n'est nécessaire pour corriger le parcours d'invitation. La migration SQL Phase 7 reste nécessaire uniquement pour les examens collectifs.

## 4. Examens blancs collectifs

Dans **Gérant → Pédagogie → Examens blancs** :

1. Sélectionne un ou plusieurs candidats dans la liste.
2. Seuls les candidats dont le statut de formation est `actif` et dont le profil utilisateur candidat est actif sont proposés. Pour qu’un candidat apparaisse dans cette liste, son dossier doit donc être passé au statut **Actif** dans la gestion des candidats.
3. Indique la date/heure d'ouverture du code et sa date/heure d'expiration.
4. Clique sur **Générer le code et planifier**.
5. Communique le code de huit caractères à tous les candidats sélectionnés.

Tous les candidats de cette session utilisent le même code et reçoivent le même ensemble de questions (l'ordre d'affichage peut être mélangé individuellement). Chacun dispose cependant de sa propre tentative : ses réponses, son chronomètre et son résultat sont enregistrés séparément. Un candidat ne peut effectuer qu'une tentative avec ce code. Un candidat non inscrit à la session ne peut pas utiliser le code. Les questions incluses dans une session programmée sont protégées contre la modification afin de préserver le sujet commun.

Les examens individuels créés avant la Phase 7 restent utilisables comme auparavant.

## 5. Tableaux de bord et navigation

### Espace candidat

Le tableau de bord regroupe les indicateurs d'examens, les prochaines séances, le dernier résultat, le solde restant, le planning de conduite, le suivi de paiement, l'accès au code d'examen et les informations personnelles.

### Espace moniteur

Le tableau de bord présente les séances planifiées, les candidats affectés, les séances terminées, les prochaines séances et le cumul des heures de conduite enregistrées. Le planning complet reste accessible depuis le menu latéral.

### Menu latéral rétractable

Sur ordinateur, utilise le bouton en haut à gauche du tableau de bord pour réduire ou déployer le menu latéral. En mode réduit, les icônes restent visibles et le contenu principal gagne de la largeur. Sur téléphone et tablette, le bouton de menu ouvre le panneau latéral et le voile de fond permet de le fermer.

## 6. Tests fonctionnels conseillés

1. Vérifie d'abord que le modèle Supabase « Invite user » utilise le lien `token_hash` décrit plus haut.
2. Crée un nouveau candidat et vérifie qu'il reçoit un e-mail d'invitation.
3. Ouvre l'e-mail dans une fenêtre privée, clique sur le lien et définis le mot de passe.
4. Vérifie que le navigateur ouvre directement le tableau de bord candidat sans repasser par la page de connexion.
5. Recommence avec un nouveau compte moniteur et vérifie l'accès à `/moniteur`.
6. Sur ordinateur, réduis et déploie le menu latéral dans chacun des espaces ; sur mobile, vérifie l'ouverture et la fermeture du menu.
7. Mets au moins deux candidats au statut de formation `actif` et vérifie que leurs profils candidats sont actifs.
8. Planifie un examen collectif pour ces candidats, puis partage le même code entre eux.
9. Connecte chaque candidat séparément et vérifie que chacun peut passer l'examen une seule fois et recevoir son propre résultat.
10. Essaie le code avec un candidat non sélectionné : l'accès doit être refusé.
11. Vérifie qu'un ancien programme individuel Phase 6 reste visible et utilisable.

## 7. Précautions et limites de validation

- Ne partage jamais `SUPABASE_SECRET_KEY` et ne la place jamais dans un composant navigateur.
- La migration SQL doit être exécutée sur le même projet Supabase que celui renseigné dans `.env.local`.
- La migration n'a pas été exécutée sur ton projet Supabase depuis cette archive : vérifie impérativement son résultat dans SQL Editor.
- Le test final de `npm run lint` et `npm run build` doit être fait dans ton environnement local après installation des dépendances.
