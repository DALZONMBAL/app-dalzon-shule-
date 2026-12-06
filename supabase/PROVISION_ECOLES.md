# Création initiale des deux écoles DALZON SHULE

La fonction `provision-dalzon-schools` prépare INSTITUT MWANGA et COMPLEXE SCOLAIRE SAINT-ESPRIT, crée leurs comptes Supabase Auth si ceux-ci n'existent pas, puis associe leurs profils au bon `school_id`.

Elle est conçue pour être relancée sans recréer les écoles déjà présentes. Si un compte Auth existe déjà, son mot de passe n'est pas modifié. Un compte déjà associé à une autre école est refusé.

## 1. Déployer la fonction

Dans le projet Supabase de DALZON SHULE :

1. Ouvrir **Edge Functions** puis créer une fonction nommée exactement `provision-dalzon-schools`.
2. Copier le contenu de `supabase/functions/provision-dalzon-schools/index.ts`.
3. Dans les paramètres de la fonction, désactiver **Verify JWT**. La fonction vérifie à la place un secret privé dédié.
4. Déployer la fonction.

## 2. Ajouter le secret privé

Dans **Project Settings → Edge Functions → Secrets** (ou les secrets de la fonction), ajouter :

- Nom : `DALZON_PROVISION_SECRET`
- Valeur : générer un secret long et aléatoire, différent du mot de passe des administrateurs.

Ne jamais mettre ce secret dans GitHub, dans le code du site, ni dans une capture d'écran. Les variables `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` doivent rester disponibles côté serveur ; ne jamais exposer la clé service_role au navigateur.

## 3. Exécuter une seule fois

Dans la fonction, ouvrir **Test** et envoyer :

En-têtes :
- `Content-Type: application/json`
- `x-dalzon-provision-key: VOTRE_SECRET_PRIVÉ`

Corps JSON :
```json
{
  "initial_password": "CHOISIR_UN_MOT_DE_PASSE_TEMPORAIRE_UNIQUE"
}
```

Utiliser un mot de passe temporaire fort, puis le changer après la première connexion. Ne pas réutiliser un mot de passe partagé entre plusieurs écoles.

## 4. Résultat attendu

La réponse doit contenir `success: true`, les deux noms d'écoles, leurs `school_id`, les adresses e-mail administrateur et les UUID Auth.

Si un compte existe déjà, la réponse indique `account_created: false` et conserve son mot de passe actuel. Il faut alors utiliser le mot de passe déjà défini ou réinitialiser ce compte depuis Supabase Auth.

## Écoles configurées

- INSTITUT MWANGA — `MWANGA-BP-320` — `insmwanga@dalzonshule.com`
- COMPLEXE SCOLAIRE SAINT-ESPRIT — `SAINT-ESPRIT-BP-440` — `saintesprit@dalzonshule.com`

L'année scolaire configurée pour les deux est `2026-2027`. Les deux logos seront ajoutés séparément dans l'application.
