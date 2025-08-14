# Export with URL - Plugin Figma

Ce plugin Figma automatise l'exportation d'images avec un renommage intelligent basé sur une URL trouvée dans le nom du calque.

## 🎯 Objectif

Le plugin facilite le workflow entre Figma et Eagle App en automatisant :

- L'exportation de calques sélectionnés en PNG
- Le renommage automatique des fichiers basé sur une URL extraite du nom du calque

## 🚀 Utilisation

1. **Sélectionnez un calque** dans Figma qui contient une URL dans son nom
2. **Lancez le plugin** depuis le menu Plugins > Development > Export with URL
3. **Cliquez sur "Exporter l'image"** dans l'interface du plugin
4. **Le fichier sera téléchargé** avec un nom basé sur l'URL extraite

## ⚙️ Fonctionnalités

- ✅ Extraction automatique d'URL depuis le nom du calque
- ✅ Nettoyage de l'URL pour créer un nom de fichier valide
- ✅ Export en PNG haute qualité
- ✅ Interface utilisateur simple et intuitive
- ✅ Messages d'erreur informatifs
- ✅ Téléchargement automatique du fichier

## 🛠️ Développement

### Prérequis

- Node.js
- npm

### Installation

```bash
npm install
```

### Compilation

```bash
npm run build
```

### Structure du projet

```
├── code.ts          # Logique principale du plugin
├── ui.html          # Interface utilisateur
├── manifest.json    # Configuration du plugin
├── package.json     # Dépendances npm
└── tsconfig.json    # Configuration TypeScript
```

## 📝 Comment ça marche

1. **Sélection** : Le plugin vérifie qu'un seul élément est sélectionné
2. **Extraction** : Une regex extrait l'URL du nom du calque : `/(https?:\/\/[^\s]+)/`
3. **Nettoyage** : L'URL est nettoyée pour créer un nom de fichier valide :
   - Suppression du protocole (`https://`)
   - Remplacement des caractères spéciaux par des underscores
   - Limitation de la longueur à 100 caractères
4. **Export** : Le calque est exporté en PNG avec une qualité 2x
5. **Téléchargement** : Le fichier est automatiquement téléchargé via le navigateur

## 🔧 Installation dans Figma

1. Ouvrez Figma Desktop
2. Allez dans **Plugins > Development > Import plugin from manifest...**
3. Sélectionnez le fichier `manifest.json` de ce projet
4. Le plugin apparaîtra dans **Plugins > Development > Export with URL**

## 🐛 Dépannage

### "Aucune URL trouvée dans le nom du calque"

- Vérifiez que le nom du calque contient une URL complète (http:// ou https://)
- Format attendu : `Nom du calque - https://example.com`

### "Sélectionnez un seul élément"

- Assurez-vous qu'exactement un calque est sélectionné
- Le plugin ne peut pas traiter plusieurs sélections simultanément

### "L'élément sélectionné ne peut pas être exporté"

- Certains types d'éléments (comme les pages) ne peuvent pas être exportés
- Sélectionnez un frame, un groupe ou un composant

## 📄 Licence

MIT
