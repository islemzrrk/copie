-- Attestation de CAPES des enseignants, stockage cloud et statistiques.
-- A executer dans la base quiz_platform (peut être relancé sans risque).

-- Attestation de CAPES déposée par l'enseignant (le fichier est dans backend/uploads ou dans le cloud)
ALTER TABLE users ADD COLUMN IF NOT EXISTS attestation_cle       VARCHAR(120);
ALTER TABLE users ADD COLUMN IF NOT EXISTS attestation_nom       VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS attestation_stockage  VARCHAR(10);
ALTER TABLE users ADD COLUMN IF NOT EXISTS attestation_le        TIMESTAMPTZ;

-- Où est stocké chaque fichier de cours : 'local' (disque) ou 's3' (cloud)
ALTER TABLE resources ADD COLUMN IF NOT EXISTS stockage VARCHAR(10) NOT NULL DEFAULT 'local';

-- Statistiques : accélère les calculs sur les tentatives
CREATE INDEX IF NOT EXISTS idx_attempts_quiz_fin ON quiz_attempts (quiz_id, fin);

-- Contrôle : enseignants sans attestation (ils devront la déposer depuis « Mon profil »)
SELECT id, nom, email, statut FROM users WHERE role = 'enseignant' AND attestation_cle IS NULL ORDER BY id;
