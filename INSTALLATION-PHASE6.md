# AutoDesk — Guide Phase 6 (version historique)

Ce guide décrit la version Phase 6, qui planifiait les examens blancs individuellement. Il est conservé uniquement pour référence historique.

**Pour installer et utiliser la version actuelle, suis exclusivement le guide `INSTALLATION-PHASE7.md`.**

La Phase 7 ajoute notamment :

- l'activation automatique du compte candidat ou moniteur après la définition du mot de passe ;
- les boutons afficher/masquer le mot de passe ;
- les tableaux de bord candidat et moniteur restructurés ;
- le menu latéral rétractable ;
- les examens blancs collectifs avec un même code pour plusieurs candidats actifs et une tentative individuelle par candidat.

La migration `supabase/sql/phase7-invitations-examens-collectifs.sql` doit être appliquée après la Phase 6 et après le correctif SQL `42501` déjà exécuté. Ne relance pas les migrations Phase 5 ou Phase 6 pour mettre à jour une installation Phase 7.
