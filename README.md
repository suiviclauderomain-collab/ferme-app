# Ferme

Application web de suivi de l'exploitation (assolement, interventions, pannes, entretien, gasoil), utilisable sur téléphone et ordinateur.

- **Données et comptes** : Supabase (tables et droits : voir le guide de mise en ligne).
- **Application** : Vite + React, dossier `src/`. Écrans déjà faits : connexion, accueil, assolement (lecture pour tous, modification réservée à Romain, recopie d'une récolte vers la suivante, export CSV).
- **Sauvegarde** : chaque dimanche, un export Excel de toutes les données est envoyé par e-mail (`sauvegarde/` et `.github/workflows/sauvegarde.yml`).

## Réglages de l'application

L'adresse du projet Supabase et la clé **publishable** (publique par conception) sont dans `src/config.js`.
Ne jamais y écrire la clé **secret** ni la clé `service_role`.

## Lancer en local

```
npm install
npm run dev
```

## Mise en ligne (Cloudflare Pages)

- Commande de build : `npm run build`
- Dossier de sortie : `dist`
- Version de Node : 20 (fichier `.nvmrc`)
