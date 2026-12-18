# FH6 Ranks

Nos records sur les PR Stunts de Forza Horizon 6 : zones de drift, panneaux de danger, radars, zones de vitesse et Trailblazers.

- Carte du Japon où chaque zone prend la couleur de celui qui détient le record
- Fiche par zone : classement, écart, courbe d'évolution, historique des runs
- Lien YouTube (avec timestamp) et capture du classement sur chaque run
- Zone de la semaine, tirée parmi les zones de drift
- Lecture publique, écriture réservée aux pilotes connectés

## Stack

Next.js 16, Drizzle ORM sur Neon Postgres, Vercel Blob pour les captures, Leaflet pour la carte.

## Lancer en local

```bash
npm install
npx vercel env pull .env.local   # récupère DATABASE_URL, BLOB_READ_WRITE_TOKEN, AUTH_SECRET
npm run db:push                  # crée les tables
npm run db:seed                  # ajoute les 111 activités et les premiers pilotes
npm run dev
```

## La carte

L'image de la carte est `public/carte.webp`. Les positions des zones sont stockées en coordonnées relatives (0 à 1), donc l'image peut être remplacée par une version plus nette tant que le cadrage reste le même. Pour placer ou corriger une zone : menu **Placer les zones**.

## Crédits

Direction visuelle guidée par [unslop](https://github.com/heydamir/unslop) de Damir Sokolovsky (CC BY 4.0).
