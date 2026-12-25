# BISO RH

MVP d'une application web de gestion du personnel pour les établissements publics en RDC : présences, congés, visiteurs et paie.

Projet préparé par Aristide Kabeya Mpiana.

> Version de démonstration, avec des données fictives. N'y enregistrez aucune donnée réelle : il n'y a pas encore de vraie connexion, et chacun peut changer de rôle.

## Fonctions

- **Présences** : pointage avec un code qui change toutes les 30 secondes, retards, heures supplémentaires, corrections motivées
- **Congés** : demande, validation en deux étapes, solde automatique
- **Visiteurs** : rendez-vous, code QR, contrôle d'identité, registre
- **Paie** : CNSS, impôt, bulletins, livre de paie, approbation par une seconde personne
- **Règles légales datées** et **journal** des actions

## Ouvrir l'application

Ouvrez `index.html` dans un navigateur. Aucune installation n'est nécessaire. Une connexion Internet sert à charger la police, les codes QR et les bulletins PDF.

## Mettre en ligne avec GitHub Pages

1. Dans le dépôt, ouvrez **Settings**, puis **Pages**.
2. Sous **Source**, choisissez **Deploy from a branch**.
3. Choisissez la branche `main` et le dossier `/ (root)`, puis **Save**.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `index.html` | Page et styles |
| `app.js` | Écrans et actions |
| `logique.js` | Règles de paie, congés, présences et données fictives |
| `tests/logique.test.js` | Tests des règles : `cd tests && node logique.test.js` |

## Limites

- Les données restent dans le navigateur de chaque utilisateur. Elles ne sont pas partagées entre appareils.
- Les SMS sont simulés.
- Les taux légaux doivent être validés par un fiscaliste ou un juriste congolais avant tout usage réel.

La version cible, décrite dans le dossier de projet, utilise Laravel, Vue.js et MySQL sur des serveurs en RDC.
