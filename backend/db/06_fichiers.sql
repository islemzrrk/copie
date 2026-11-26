-- Téléversement de fichiers : une ressource peut être un lien OU un fichier de l'appareil.
-- A executer dans la base quiz_platform (peut être relancé sans risque).

ALTER TABLE resources ADD COLUMN IF NOT EXISTS fichier_nom    VARCHAR(255);
ALTER TABLE resources ADD COLUMN IF NOT EXISTS fichier_chemin VARCHAR(80);
ALTER TABLE resources ADD COLUMN IF NOT EXISTS fichier_taille INTEGER;

-- Un fichier n'a pas d'adresse web
ALTER TABLE resources ALTER COLUMN url DROP NOT NULL;

-- Nouveaux types « document » (Word, PowerPoint, Excel, texte, images...) et « audio »
-- La colonne doit pouvoir contenir « document » (8 caractères)
ALTER TABLE resources ALTER COLUMN type TYPE VARCHAR(20);
-- On supprime toute ancienne contrainte sur le type, quel que soit son nom
DO $$
DECLARE c RECORD;
BEGIN
  FOR c IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'resources'::regclass AND contype = 'c'
      AND conname <> 'resources_source_check'
      AND pg_get_constraintdef(oid) ILIKE '%type%'
  LOOP
    EXECUTE format('ALTER TABLE resources DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;
ALTER TABLE resources ADD CONSTRAINT resources_type_check
  CHECK (type IN ('pdf', 'video', 'lien', 'document', 'audio'));

-- Une ressource a toujours une source : une adresse ou un fichier
ALTER TABLE resources DROP CONSTRAINT IF EXISTS resources_source_check;
ALTER TABLE resources ADD CONSTRAINT resources_source_check
  CHECK (url IS NOT NULL OR fichier_chemin IS NOT NULL);

SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'resources' ORDER BY ordinal_position;
