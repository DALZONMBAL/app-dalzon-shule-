# Mise en service des nouveaux modules DALZON SHULE

Les fichiers de l'application sont dans le dépôt GitHub. Les éléments Supabase ci-dessous doivent aussi être activés : un commit GitHub ne déploie pas automatiquement une migration SQL ni une Edge Function.

## 1. Réparer et synchroniser la base Supabase

1. Ouvrir le projet Supabase de DALZON SHULE.
2. Aller dans **SQL Editor** puis **New query**.
3. Ouvrir `supabase/migrations/20261128_repair_missing_school_tables.sql` dans GitHub.
4. Copier tout son contenu dans SQL Editor et exécuter une seule fois. Cette migration ajoute les champs `email`, `phone` et `address` utilisés par le formulaire des élèves, et crée `teachers` et `subjects` si ces tables sont absentes. Elle ne supprime aucune donnée.
5. Si `20261105_dalzon_roles_and_rls.sql` n'a jamais été exécutée, l'exécuter ensuite. Si elle a déjà été exécutée, ne pas la relancer.
6. Si Supabase affiche une erreur, arrêter et transmettre le message exact avant toute autre modification. Ne pas désactiver RLS.

La migration de réparation crée les structures manquantes utilisées par `app.js`. La migration de novembre ajoute ensuite les liaisons des comptes et les règles de sécurité avancées par rôle.

## 2. Déployer la création sécurisée des comptes

Fichier source : `supabase/functions/admin-create-user/index.ts`.

1. Dans Supabase, ouvrir **Edge Functions**.
2. Créer une fonction nommée exactement `admin-create-user`.
3. Coller le contenu du fichier ci-dessus dans l'éditeur de la fonction.
4. Déployer la fonction.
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
