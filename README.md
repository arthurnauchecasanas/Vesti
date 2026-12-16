# VESTY — Ton dressing, ton styliste personnel

Première version interactive (v0.1) de VESTY, une app mobile de styliste personnel.
Slogan : *Ton dressing, ton style, des possibilités infinies.*

## Lancer le projet

```bash
npm install
npm run dev              # http://localhost:5173 (ouvre-le sur ton téléphone via l'IP locale)
npm run build            # le site web → dist/
npm start                # sert le site (dist/) sur http://localhost:8787 (PORT pour changer)
npm test                 # série + schéma de la base (migrations et règles d'accès, sur un Postgres en mémoire)
npm run build:functions  # régénère supabase/functions/ depuis supabase/src/
npm run build:artifact   # un seul fichier HTML autonome → dist-artifact/index.html
```

## Mettre le site en ligne

La version site web est une vraie app installable : icône sur l'écran d'accueil (« Ajouter à l'écran d'accueil »),
plein écran, appareil photo qui s'ouvre directement, météo réelle de ta position, et fonctionne hors connexion.

Le site est **100 % statique** (`dist/`) : n'importe quel hébergeur statique convient (Cloudflare Pages, Render, GitHub Pages, ou
ton propre serveur nginx). Commande de build `npm run build`, dossier `dist`. Les comptes, les données, les photos et l'IA sont sur **Supabase**.

Variables à régler chez l'hébergeur **avant le build** (Vite les inscrit dans le site, il faut donc rebuilder après un changement) :
`VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` (voir `.env.example`). Sans elles, l'app reste en mode invité.

### Mettre en place Supabase

1. **Base** : SQL Editor > New query, coller `supabase/migrations/20261216180000_vesty_accounts.sql`, Run (une seule fois).
2. **Fonctions** : Edge Functions > Deploy a new function > Via editor, créer `ai` et `delete-account` avec le contenu de
   `supabase/functions/<nom>/index.ts`, et désactiver « Verify JWT » (elles vérifient elles-mêmes l'utilisateur).
   Ou avec la CLI : `npx supabase functions deploy`.
3. **IA** : Edge Functions > Secrets, ajouter `ANTHROPIC_API_KEY`. Facultatif : `VESTI_MODEL`, `VESTI_AI_PER_DAY`
   (appels par jour, par utilisateur et par type, 60 par défaut), `VESTI_AI_GLOBAL_PER_DAY` (tous utilisateurs, 500 par défaut).
4. **Authentication > URL Configuration** : Site URL = adresse du site ; ajouter cette adresse (et `http://localhost:5173/`) aux Redirect URLs.
5. **Authentication > Sign In / Providers > Email** : longueur minimale du mot de passe = 8.
6. **Authentication > Emails > SMTP** : brancher un service d'envoi. L'envoi intégré à Supabase est réservé aux essais.
7. **Advisors > Security** : vérifier qu'aucune alerte ne concerne les tables de VESTY.

Ne jamais mettre une clé `secret` / `service_role` dans une variable `VITE_`, dans le dépôt ou dans le site.

Il faut du HTTPS (fourni par ces hébergeurs) pour la caméra, la géolocalisation et l'installation.

## Stack

- **React 18 + TypeScript + Vite** : web app mobile-first (PWA-ready).
  Pour l'App Store / Play Store, la même base s'emballe avec **Capacitor** (`npx cap add ios`),
  ce qui donne accès à l'appareil photo natif sans réécrire l'interface.
- **CSS maison** (design tokens dans `src/styles/global.css`), icônes `lucide-react`.
- Polices Google Fonts : Bodoni Moda (logo), Instrument Serif (titres), Manrope (interface).
- **Supabase** : Auth (e-mail + mot de passe), Postgres avec Row Level Security, Storage privé, Edge Functions (IA).

## Architecture

```
src/
  domain/        types (Garment, Outfit, Profile…) et catalogue (catégories, styles, palette)
  data/demo.ts   dressing de démonstration (30 pièces) + météo de démo
  store/         état global (reducer) + orchestration de la génération
  services/
    ai/          couche IA : interface StylistAI, prompts, schémas JSON, validation
      claudeArtifact.ts  Claude via claude.ai (aucune clé)
      claudeSupabase.ts  Claude via la fonction Edge "ai" (clé côté serveur, utilisateurs connectés)
      validate.ts        n'accepte QUE des identifiants présents dans le dressing
    stylist/     moteur local (règles d'harmonie, météo, goûts appris), sans IA
    supabase.ts  client Supabase (URL + clé publique)
    account/     comptes et synchronisation (état + photos)
    storage/     copie sur l'appareil (localStorage) : l'app marche hors connexion
    weather/     Open-Meteo (gratuit, sans clé) + préréglages de démo
    image.ts     compression des photos, estimation de la couleur
  components/    TabBar, OutfitBoard (composition flat-lay), GarmentArt (illustrations SVG), formulaires…
  screens/       Onboarding, Accueil, Dressing, Scanner, Tenue, Messages, Profil (avec les statistiques), Paramètres
supabase/
  migrations/    schéma, règles d'accès (RLS), bucket des photos, amis, messages, filtre de gros mots
  src/           sources des fonctions Edge, regroupées dans functions/ par npm run build:functions
  tests/         tests du schéma et des règles d'accès
server/index.ts  petit serveur Node qui sert dist/ (facultatif)
```

### Règle absolue : jamais de vêtement inventé
Claude reçoit le dressing sous forme `{id, nom, catégorie, couleur, styles…}` et doit répondre
avec des **identifiants**. `validateOutfits()` rejette toute tenue dont un id n'existe pas
ou n'est pas dans la bonne catégorie, côté app **et** côté serveur. Si rien de valide ne revient,
le moteur local prend le relais et l'interface l'indique (« Moteur local »).

### Apprentissage des goûts
`services/stylist/taste.ts` tient un modèle de préférences simple : score par pièce, par paire
de pièces, par style et par couleur. Il évolue avec « J'aime / Pas pour moi », les sauvegardes et
« Je la porte aujourd'hui ». Ce résumé est envoyé à Claude et utilisé par le moteur local.

### Série et patchs brodés

`src/services/streak/streak.ts` (logique pure, testée par `npm test`). Un jour compte dès une action légère : ouvrir une tenue, aimer, sauvegarder, porter, ajouter ou modifier une pièce. Jours calculés en heure locale ; un jour manqué remet la série à zéro, sauf si des gels la couvrent (1 gel tous les 7 jours de série, 2 au maximum, utilisés automatiquement). Paliers 3, 7, 14, 30, 60, 100, 200 et 365 jours : badges, un nouveau patch brodé à chaque palier (`src/components/Patch.tsx`, SVG avec bord de feutre et texture de fils), thèmes « Mandarine » et « Or ». Une partie des patchs prend la couleur du thème. La série est enregistrée dans l'état de l'app, donc synchronisée avec le compte.

### Amis : QR code, code d'ami, séries et tenues du jour

Écran « Mes amis » (bouton en haut de l'accueil, ou Profil). Chaque compte a un **code d'ami** de 8 caractères (`K7QM-2PXD`, sans 0/1/I/L/O)
et un **QR code** qui contient un lien d'invitation `https://<site>/#ami=CODE` : scanné avec VESTY (caméra, `BarcodeDetector` ou `jsQR`)
ou avec l'appareil photo du téléphone, il ouvre VESTY avec le code prêt à ajouter. On peut aussi taper le code. Une demande est acceptée
ou refusée ; deux demandes croisées deviennent une amitié directement. On peut retirer un ami.

Entre amis : la **série** de chacun (jours, record, patch, 7 derniers jours) avec une comparaison côte à côte, et la **tenue du jour**
(celle portée aujourd'hui, sinon le look du jour) sur l'accueil (« Les looks de mes amis »). Réglages : tenue **privée** (par défaut,
elle n'est même pas envoyée) ou **visible par mes amis**, et partage de la série (activé par défaut). Le reste du dressing n'est jamais partagé.

- Code : `src/services/friends/` (codes, démo, client Supabase), `src/store/friends.tsx`, `src/components/FriendsSheet.tsx`, `QrCode.tsx`, `QrScanner.tsx`.
- Base : `supabase/migrations/20261217120000_friends.sql` (tables `friend_profiles`, `friend_requests`, `friendships`, `friend_shares`,
  RLS en lecture seule sur ses propres lignes et celles de ses amis, écriture uniquement par fonctions `security definer` qui vérifient `auth.uid()`).
  Testée sur Postgres 16 avec un `auth.uid()` simulé. **Pas encore appliquée** au projet Supabase.
- Branchement : `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` au build, et `setFriendsAuth(() => session?.access_token ?? null)` une fois Supabase Auth en place.
  Sans cela (aperçu Claude, mode invité), l'écran tourne en **mode démo** avec des amis fictifs gardés sur l'appareil.

## Ce qu'il faut configurer

| Besoin | Quoi faire | Statut v0.1 |
| --- | --- | --- |
| Claude dans l'aperçu claude.ai | Rien : l'app utilise `claude.use("sample")` et demande l'accord de l'utilisateur au premier appel | Prêt |
| Claude sur le site web | Fonction Edge `ai` + secret **`ANTHROPIC_API_KEY`** dans Supabase. Réservé aux utilisateurs connectés, avec limites d'appels | Prêt, à déployer |
| Modèle | Secret `VESTI_MODEL` (défaut `claude-opus-5-5`) ; fallback automatique côté serveur si le modèle refuse | Prêt |
| Météo réelle | Aucune clé (Open-Meteo). Nécessite la géolocalisation, donc l'app servie sur son propre domaine en HTTPS | Prêt hors aperçu |
| Comptes utilisateurs + photos dans le cloud | Voir « Mettre en place Supabase ». Inscription, connexion, mot de passe oublié, suppression du compte. Sans compte, l'app reste en mode invité (données sur l'appareil) | Prêt, à déployer |
| Détourage des photos | v0.1 : détourage local (`services/cutout.ts`) : contour du vêtement fourni par Claude puis affiné sur les couleurs (tout fond) ; sinon fond uni par remplissage, ou segmentation des couleurs (fond chargé, moins précis). Pour un détourage pro sur tous les fonds dans l'app installée : modèle de segmentation (ex. U2-Net via onnxruntime-web) ou service type remove.bg / Photoroom. Le fond blanc n'est jamais appliqué automatiquement : bouton manuel, avec retour à la photo d'origine | Manuel, modèle pro en v2 |

## Limites connues de la v0.1

- En mode invité, les données restent sur l'appareil (localStorage). Beaucoup de photos peuvent remplir le stockage : l'app prévient.
- Avec un compte, la dernière modification gagne : si deux appareils modifient le dressing hors connexion en même temps, le dernier envoyé l'emporte.
- Une photo remplacée ou supprimée reste dans le stockage privé du compte jusqu'à la suppression du compte.
- Les comptes créés avant Supabase (Netlify Blobs) ne sont pas transférés : il faut recréer un compte. Si l'ancien dressing est encore sur l'appareil et que l'adresse est la même, il est repris automatiquement.
- Dans l'aperçu claude.ai, la caméra s'ouvre via le sélecteur de fichiers (photo ou galerie).
- Sans Claude, le scanner estime seulement la couleur ; type, matière et style sont à compléter à la main.
