# Carte des LLM par entreprise

Carte interactive (D3.js) de 97 modèles de langage, regroupés par entreprise. Site statique : aucun serveur à gérer.

## Contenu du dossier

```
index.html                     page
css/style.css                  styles
js/app.js                      logique D3
data/llm_landscape.json        données (le seul fichier à mettre à jour chaque semaine)
assets/stamp-*.png             tampons du logo
scripts/validate.py            vérifie le format du JSON
scripts/sync_prices.py         met à jour prix et contextes depuis OpenRouter (optionnel)
scripts/openrouter_map.json    correspondances id du modèle -> id OpenRouter (vide au départ)
.github/workflows/maj-hebdo.yml  tâche du lundi
lancer.bat / lancer.command    ouverture en local (Windows / Mac)
.nojekyll                      demande à GitHub Pages de servir les fichiers tels quels
```

## Publier sur GitHub Pages

1. Créez un compte sur github.com, puis un dépôt (par exemple `carte-llm`). Gratuit : le dépôt doit être **public**.
2. Envoyez le contenu de ce dossier à la racine du dépôt. Avec git :
   ```
   git init
   git add .
   git commit -m "Première version"
   git branch -M main
   git remote add origin https://github.com/VOTRE-NOM/carte-llm.git
   git push -u origin main
   ```
   Le glisser-déposer du site web peut oublier les dossiers cachés comme `.github` : préférez git ou GitHub Desktop.
3. Dans le dépôt : **Settings, Pages**. Source : **Deploy from a branch**, branche **main**, dossier **/ (root)**, puis Save.
4. Après une à deux minutes, la carte est en ligne à `https://VOTRE-NOM.github.io/carte-llm/`.

## Mettre à jour les données chaque semaine

**À la main** : modifiez `data/llm_landscape.json` (même format), envoyez le changement. Le site se met à jour en environ une minute. Pensez à changer `metadata.lastUpdated` et `verifiedDate` des modèles que vous avez contrôlés, et `totalModels` si vous ajoutez ou retirez un modèle.

**Automatique pour les prix** : la tâche `maj-hebdo.yml` s'exécute chaque lundi (et à la demande, onglet Actions, « Run workflow »).
- Elle lit l'API publique d'OpenRouter pour les modèles listés dans `scripts/openrouter_map.json`, par exemple `{"claude-sonnet-5-5": "anthropic/claude-sonnet-5.5"}`. Vérifiez chaque identifiant OpenRouter avant de l'ajouter : tant que le fichier est vide, rien n'est modifié.
- Elle ne touche qu'aux prix et au contexte. Catégorie, usages, latence et statut restent saisis à la main.
- Elle propose les changements dans une **pull request** à relire avant de fusionner. Activez d'abord **Settings, Actions, General, Workflow permissions, Allow GitHub Actions to create and approve pull requests**.

Avant d'envoyer un JSON modifié : `python scripts/validate.py`.

## Ouvrir en local

Double-cliquez sur `lancer.bat` (Windows) ou `lancer.command` (Mac : `chmod +x lancer.command` une fois). Un serveur démarre et la page s'ouvre sur `http://localhost:8000`. Fermez la fenêtre du terminal pour l'arrêter.

Ouvrir `index.html` directement ne fonctionne pas pour les données : le navigateur bloque la lecture du JSON. La page propose alors de choisir le fichier à la main.

## À savoir

- Un site GitHub Pages gratuit est public, données comprises.
- D3 et les polices se chargent depuis des serveurs externes : une connexion internet est nécessaire.
- Les limites et conditions de l'offre gratuite peuvent changer : vérifiez la documentation de GitHub Pages.
