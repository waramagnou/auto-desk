# AutoDesk

AutoDesk est une application web de gestion administrative et de suivi pédagogique destinée aux auto-écoles.

## Stack technique

- Next.js 16 avec App Router
- React 19
- JavaScript et JSX (pas TypeScript)
- Tailwind CSS v4
- Supabase PostgreSQL
- Supabase Auth
- Supabase Storage
- Lucide React
- Police Inter Variable (hébergée localement via Fontsource)

## Pré-requis

- Node.js 24 recommandé pour l'environnement actuel du projet
- npm
- Un projet Supabase
- Git

## Installation

```bash
npm install
```

Copier `.env.example` vers `.env.local`, puis compléter les valeurs depuis le tableau de bord Supabase :

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
APP_URL=http://localhost:3000
```

**Ne jamais publier `.env.local`.** La variable `SUPABASE_SECRET_KEY` est réservée au serveur. Elle ne doit jamais être préfixée par `NEXT_PUBLIC_` ni importée dans un composant client.

Démarrer le serveur :

```bash
npm run dev
```

Application locale : http://localhost:3000

## Commandes utiles

```bash
npm run dev       # Développement
npm run lint      # ESLint
npm run build     # Build de production
npm run start     # Serveur de production
```

## Organisation

```text
app/                 Routes Next.js (pages, layouts, route handlers)
components/          Composants partagés de présentation
features/            Fonctionnalités métier et actions serveur par domaine
lib/                 Clients techniques et utilitaires transversaux
public/              Images et ressources statiques
supabase/sql/        Scripts SQL à exécuter dans Supabase SQL Editor
```

Les opérations métier sont regroupées par domaine dans `features/`. Les composants partagés ne doivent pas contenir de logique d'accès aux données.

## Rôles

- `gerant` : administration de l'auto-école, gestion des candidats et des moniteurs.
- `moniteur` : accès à son espace et à son planning.
- `candidat` : accès à son espace personnel et à ses examens.

Les comptes sont créés par le Gérant et activés par invitation. Il n'existe pas d'inscription publique libre.

## Sécurité

- Les pages et actions sensibles vérifient le rôle côté serveur.
- Le client Supabase navigateur utilise la clé publishable.
- Le client Supabase administratif utilise `SUPABASE_SECRET_KEY` et doit rester côté serveur.
- Les politiques RLS demeurent actives selon les règles définies dans Supabase.
- Toute suppression définitive doit vérifier les dépendances historiques avant d'effacer un compte ou un dossier.
- Ne jamais ajouter une clé, un mot de passe ou un jeton dans Git.

## Décisions métier importantes

- Le Gérant programme les séances de conduite.
- Les paiements sont enregistrés par le Gérant ; aucun paiement direct en ligne n'est prévu.
- Le Moniteur ne gère pas la banque de questions.
- Seul le Gérant gère les catégories et les questions.
- Le module pédagogique utilise des examens blancs chronométrés, sans afficher les corrections détaillées au candidat.

## Supabase

Les scripts SQL complémentaires se trouvent dans `supabase/sql/`. Lire les commentaires de chaque script et vérifier l'environnement avant exécution.

Pour le module Moniteurs, exécuter `supabase/sql/moniteurs-setup.sql` dans le SQL Editor du projet Supabase utilisé par `.env.local`.

## Contributions et modifications

Avant toute modification importante :

1. Vérifier la branche Git et l'état du dépôt.
2. Lire `AGENTS.md`.
3. Examiner les imports et les usages d'un fichier avant de le déplacer ou de le supprimer.
4. Faire une modification ciblée.
5. Lancer `npm run lint` et `npm run build`.
6. Tester la fonctionnalité avec les rôles concernés.
