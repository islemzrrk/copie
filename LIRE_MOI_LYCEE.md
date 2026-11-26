# Mise à jour : application réservée au lycée

Aucun nouveau package à installer.

1. Arrêter les deux serveurs (Ctrl + C).
2. Extraire ce zip dans `plateforme-quiz-sprint1` et accepter le remplacement des fichiers.
3. pgAdmin : clic droit sur `quiz_platform` > Query Tool, ouvrir `backend/db/03_lycee_seulement.sql`,
   exécuter avec ▶. Le résultat doit montrer 4 niveaux actifs (lycée) et `fac` à `false`.
4. Relancer `npm run dev` dans `backend`, puis dans `frontend`.

Pour réactiver la faculté un jour : UPDATE niveaux SET actif = TRUE WHERE code = 'fac';
