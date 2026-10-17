# Coralie Simonis — Psychologue enfants & ados

Site vitrine statique (HTML, CSS, JavaScript, sans outil de build) : thérapie assistée par l'animal à Charneux.

## Fichiers

- `index.html` — la page d'accueil (accueil en 3D, approche, bienfaits, publics, qui suis-je, FAQ, contact)
- `mentions-legales.html` — mentions légales et confidentialité
- `assets/site.css` — styles (direction artistique « pop » : bleu, rose, jaune, menthe)
- `assets/travelling.js` — le travelling 3D de l'accueil (Three.js, chargé depuis jsDelivr)
- `assets/logo.svg` — logo et favicon

## Voir le site

Ouvrir `index.html` dans un navigateur récent, avec une connexion internet (police et bibliothèque 3D).

## À compléter

Les textes provisoires sont signalés par la classe `todo` (hachures roses) :
prénoms et apparence du 3e lapin et des hamsters, parcours et n° d'agrément de Coralie,
réponses de la FAQ (première séance, tarifs, météo, tenue), hébergeur et n° BCE dans les mentions légales.

Pour ajouter un animal dans le travelling : créer son modèle dans `assets/travelling.js`
(voir `makeYellow` ou `makeLionhead`), le placer avec `place(...)`, et mettre à jour sa carte (`.cap`) dans `index.html`.
