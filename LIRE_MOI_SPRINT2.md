# Sprint 2 : les cours

Aucun nouveau package à installer (pas de `npm install`).

## 1. Arrêter les serveurs
Ctrl + C dans les deux terminaux (back-end et front-end).

## 2. Copier les fichiers
Extraire ce zip dans `plateforme-quiz-sprint1` (le dossier qui contient `backend` et `frontend`)
et accepter le remplacement des fichiers existants.

## 3. Base de données (pgAdmin, base quiz_platform)
Clic droit sur `quiz_platform` > Query Tool, puis exécuter avec ▶ :
1. `backend/db/04_cours.sql`  (obligatoire : tables courses, resources, enrollments)
2. `backend/db/05_demo_cours.sql`  (facultatif : comptes et cours de démonstration)

Comptes de démonstration créés par le script 05 :
- Enseignant : prof.demo@copie.tn / Prof2026!
- Élève (Bac) : eleve.demo@copie.tn / Eleve2026!

## 4. Relancer
    cd backend
    npm run dev

et, dans un second terminal :

    cd frontend
    npm run dev

## 5. Parcours à tester
1. Enseignant : « Mes cours » > Nouveau cours > ajouter une ressource > Publier.
2. Élève de la même année : « Cours » > ouvrir le cours > S'inscrire > voir les ressources.
3. Élève d'une autre année : le cours n'apparaît pas dans son catalogue.
