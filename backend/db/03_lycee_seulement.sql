-- Application réservée au lycée : le niveau « Faculté » n'est plus proposé.
-- Le niveau reste en base (colonne actif = false) : les comptes existants ne sont pas touchés,
-- et pour le réactiver un jour : UPDATE niveaux SET actif = TRUE WHERE code = 'fac';
-- A executer dans la base quiz_platform (peut être relancé sans risque).

ALTER TABLE niveaux ADD COLUMN IF NOT EXISTS actif BOOLEAN NOT NULL DEFAULT TRUE;

UPDATE niveaux SET actif = FALSE WHERE code = 'fac';

-- Contrôle : 4 niveaux actifs (lycée) et « fac » désactivé
SELECT code, libelle, actif FROM niveaux ORDER BY ordre;
