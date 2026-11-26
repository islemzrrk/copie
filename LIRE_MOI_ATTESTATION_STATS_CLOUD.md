# Attestation de CAPES, tableaux de bord et stockage cloud

À appliquer APRÈS la mise à jour « recommandations de la professeure » (scripts 08 et 09).
Aucun nouveau package à installer pour le mode local.

## Installation
1. Arrêter les deux serveurs (Ctrl + C).
2. Extraire ce zip dans `plateforme-quiz-sprint1` et accepter le remplacement des fichiers.
3. pgAdmin, base quiz_platform > Query Tool : exécuter `backend/db/10_attestation_cloud.sql` avec ▶.
4. Relancer `npm run dev` dans `backend`, puis dans `frontend`.

## Ce qui change
- Inscription enseignant : l'attestation de CAPES (PDF, JPG, PNG, 10 Mo) est obligatoire.
- L'administrateur la consulte (bouton « Voir ») et ne peut valider un enseignant que si elle est déposée.
- Les enseignants déjà inscrits déposent la leur depuis Mon profil.
- Tableau de bord (menu du haut) : statistiques et graphiques pour l'élève, l'enseignant et l'administrateur.

## Stockage cloud (facultatif)
Par défaut, les fichiers restent dans `backend/uploads`. Pour utiliser un cloud compatible S3
(AWS S3, Cloudflare R2, Supabase Storage, MinIO...) :
1. `cd backend` puis `npm install @aws-sdk/client-s3`
2. Dans `backend/.env`, décommenter et remplir les lignes STORAGE_DRIVER, S3_BUCKET, S3_ACCESS_KEY_ID,
   S3_SECRET_ACCESS_KEY, S3_REGION et S3_ENDPOINT (voir `.env.example`).
3. Relancer le back-end.
Les anciens fichiers restent lisibles : chaque fichier mémorise où il est stocké.
