# AutoDesk — Phase 4 : séances de conduite et paiements

Cette archive reprend la Phase 3 (candidats, moniteurs et véhicules) et ajoute les modules de planification/suivi des séances et de gestion des paiements.

L'archive ne contient pas `.env.local`, `.git`, `node_modules` ni `.next`. Conserve ton fichier `.env.local` actuel.

## 1. Installer la version

Fais une copie de sauvegarde de ton projet local. Extrais ensuite l'archive et fusionne le contenu du dossier `auto-desk-phase-4-seances-paiements` avec ton dossier de projet, en remplaçant les fichiers existants.

Ne remplace pas :
- `.env.local` ;
- `.git` ;
- `node_modules`.

À la racine du projet :

```powershell
npm install
```

## 2. Exécuter la migration Supabase

Dans le même projet Supabase que celui indiqué par `NEXT_PUBLIC_SUPABASE_URL` dans `.env.local` :

1. Ouvre **SQL Editor**.
2. Crée une nouvelle requête.
3. Copie le contenu complet de `supabase/sql/phase4-seances-paiements.sql`.
4. Exécute le script.
5. Vérifie les résultats de fin : les huit colonnes de contrôle doivent afficher `true`, et la seconde requête doit afficher les trois contraintes `ex_seances_*`.

Le script complète les tables `seances_conduite` et `paiements` déjà existantes. Il n'efface aucune séance ni aucun paiement. Il échoue volontairement si une des trois contraintes anti-chevauchement requises a disparu.

## 3. Fonctions ajoutées

### Séances de conduite

- `/gerant/seances` : planning, filtres, compteurs et accès aux détails.
- `/gerant/seances/nouveau` : création et affectation d'un candidat, d'un moniteur et d'un véhicule.
- `/gerant/seances/[id]` : détail, suivi, durée réelle, observations et annulation.
- `/gerant/seances/[id]/modifier` : modification d'une séance encore programmée.
- `/moniteur/planning` : consultation des séances attribuées, du candidat, du véhicule et de la durée.

Le Gérant est le seul à programmer, modifier ou annuler les séances. Une séance effectuée doit avoir une durée réelle positive. L'annulation conserve la ligne dans l'historique.

PostgreSQL empêche les chevauchements pour un même candidat, un même moniteur ou un même véhicule. Les séances annulées et les absences ne réservent plus ces ressources.

### Paiements

- `/gerant/paiements` : synthèse financière de chaque candidat.
- `/gerant/paiements/[candidatId]` : historique des versements et saisie d'un nouveau paiement.
- Le coût total de formation continue d'être défini dans la création et la modification du dossier candidat.
- Total versé = somme des paiements enregistrés.
- Solde restant = coût total de formation − total versé.
- La base de données refuse tout versement supérieur au solde et refuse de réduire le coût sous le montant déjà payé.

Les paiements restent manuels : aucun paiement en ligne n'a été ajouté.

## 4. Vérifier l'application

```powershell
npm run lint
npm run build
npm run dev
```

Tester avec des données fictives :

1. Programmer deux séances qui se chevauchent pour le même moniteur : la deuxième doit être refusée.
2. Refaire le test avec le même véhicule, puis avec le même candidat.
3. Modifier une séance encore programmée, puis l'annuler et vérifier qu'elle reste visible dans l'historique.
4. Marquer une séance comme effectuée avec une durée réelle et vérifier le planning du moniteur.
5. Enregistrer plusieurs versements pour un candidat.
6. Tenter un versement supérieur au solde : il doit être refusé.
7. Tenter de réduire le coût de formation sous le total déjà encaissé : la modification doit être refusée.

Ne teste pas les contraintes financières avec des paiements réels sans sauvegarde préalable.
