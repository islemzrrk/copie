# Sprint 3 (corrigé) : fichiers de l'ordinateur et quiz générés

Ce qui est ajouté, sans rien retirer de l'existant (niveaux, matières, validation des comptes, cours) :
1. L'enseignant ajoute un fichier de son ordinateur (PDF, Word, PowerPoint, Excel, image, vidéo...) ou un lien.
2. La matière et les niveaux de l'enseignant sont choisis une fois pour toutes à l'inscription : ils ne sont plus modifiables.
3. Génération automatique d'un quiz à partir du cours, relecture, publication, passage par l'élève et correction.

## 1. Arrêter les serveurs
Ctrl + C dans les deux terminaux.

## 2. Copier les fichiers
Extraire ce zip dans `plateforme-quiz-sprint1` (le dossier qui contient `backend` et `frontend`)
et accepter le remplacement des fichiers existants.

## 3. Installer 3 nouveaux packages (back-end uniquement)

    cd backend
    npm install multer pdf-parse@1.1.1 mammoth

## 4. Base de données
Automatique : au démarrage, le serveur applique lui-même `06_fichiers.sql` et `07_quiz.sql` (sans risque s'ils sont déjà appliqués).
Si le terminal affiche « Base de donnees a jour », il n'y a rien à faire. Sinon, exécuter ces deux fichiers dans pgAdmin (Query Tool).

## 5. Générer les quiz avec l'IA (facultatif)
Sans clé, une méthode locale transforme des phrases du cours en questions (qualité moyenne, à relire).
Avec une clé API Anthropic, ajouter dans `backend/.env` :

    ANTHROPIC_API_KEY=votre_cle

## 6. Relancer
    cd backend
    npm run dev

et, dans un second terminal :

    cd frontend
    npm run dev

## 7. Parcours à tester
1. Enseignant : Mes cours > Modifier un cours > « Fichier de mon appareil » : envoyer un PDF ou un .docx contenant du texte.
2. Même page, section Quiz > « Générer le quiz » > relire, corriger, publier.
3. Élève inscrit au cours : page du cours > Quiz > Commencer > Rendre ma copie > correction.
4. Enseignant : Mon profil affiche sa matière et ses niveaux, sans possibilité de les modifier.

Les fichiers envoyés sont stockés dans `backend/uploads` (ignoré par Git).
