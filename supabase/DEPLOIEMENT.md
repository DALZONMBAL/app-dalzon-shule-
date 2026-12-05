# Mise en service des nouveaux modules DALZON SHULE

Les fichiers de l'application sont dans le dépôt GitHub. Les éléments Supabase ci-dessous doivent aussi être activés : un commit GitHub ne déploie pas automatiquement une migration SQL ni une Edge Function.

## 1. Réparer et synchroniser la base Supabase

1. Ouvrir le projet Supabase de DALZON SHULE.
2. Aller dans **SQL Editor** puis **New query**.
3. Ouvrir `supabase/migrations/20261128_repair_missing_school_tables.sql` dans GitHub.
4. Copier tout son contenu dans SQL Editor et exécuter une seule fois. Cette migration ajoute les champs `email`, `phone` et `address` utilisés par le formulaire des élèves, et crée `teachers` et `subjects` si ces tables sont absentes. Elle ne supprime aucune donnée.
5. Si `20261105_dalzon_roles_and_rls.sql` n'a jamais été exécutée, l'exécuter ensuite. Si elle a déjà été exécutée, ne pas la relancer.
6. Exécuter `20261205_school_management_phase1.sql`. Le bloc PostgreSQL DO a été corrigé ; cette migration ajoute les champs des reçus, présences, notes et logos sans supprimer les anciennes données.
7. Exécuter `20261205_school_identity_access_fix.sql`. Elle ajoute les couleurs de l'école et les droits de lecture/modification de son propre établissement.
8. Exécuter ensuite `20261205_multischool_isolation.sql` uniquement après avoir vérifié que les lignes historiques des tables scolaires possèdent bien un `school_id`. Cette migration ajoute une barrière RLS restrictive à chaque table scolaire et conserve le catalogue national comme référentiel commun.
9. Si cette migration signale des lignes sans `school_id`, arrêter : ne pas les rattacher au hasard. Il faut d'abord identifier l'établissement propriétaire de ces lignes et les rattacher correctement.
10. Si Supabase affiche une autre erreur, arrêter et transmettre le message exact avant toute autre modification. Ne pas désactiver RLS.

Les migrations sont additives et préservent les données existantes. Elles doivent être exécutées dans cet ordre pour que les fonctions de sécurité et les policies soient disponibles.

## 2. Déployer ou redéployer la création sécurisée des comptes

Fichier source : `supabase/functions/admin-create-user/index.ts`.

1. Dans Supabase, ouvrir **Edge Functions**.
2. Si la fonction existe déjà, ouvrir cette fonction pour la mettre à jour ; sinon, la créer sous le nom exact `admin-create-user`.
3. Copier le contenu actuel de `supabase/functions/admin-create-user/index.ts` depuis GitHub dans l'éditeur.
4. Cliquer sur **Deploy updates** (ou **Déployer**) pour publier la version corrigée.
5. Vérifier que les variables serveur Supabase `SUPABASE_URL`, `SUPABASE_ANON_KEY` et `SUPABASE_SERVICE_ROLE_KEY` sont disponibles dans l'environnement de la fonction.

**Important :** la clé `service_role` reste uniquement côté serveur dans les secrets Supabase. Ne jamais la copier dans `index.html`, `app.js`, GitHub Pages ou un navigateur.

## 3. Contrôles à effectuer

- Créer un compte de test pour chaque rôle.
- Vérifier qu'un élève ne voit que ses propres notes, présences et paiements.
- Vérifier qu'un parent ne voit que les enfants associés à son compte.
- Attribuer un enseignant à une classe dans le formulaire Classes, puis vérifier que cet enseignant voit cette classe.
- Saisir une note, ouvrir le bulletin, puis utiliser **Imprimer / PDF**.
- Enregistrer une présence et un paiement.
- Tester chaque action avec un compte non administrateur pour vérifier que les permissions sont appliquées par Supabase, pas seulement masquées dans l'interface.

Les bulletins produits par cette première version calculent une moyenne pondérée à partir des notes et coefficients présents dans la base. Le modèle officiel de bulletin EPST, les périodes/trimestres, les maxima par branche, les appréciations, les signatures et le classement doivent être ajustés aux paramètres exacts de l'établissement avant utilisation officielle.
