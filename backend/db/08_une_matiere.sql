-- Règle : un enseignant n'a qu'UNE matière, mais peut enseigner plusieurs niveaux.
-- A executer dans la base quiz_platform (peut être relancé sans risque).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Données de démonstration : le « Prof Démo » (4 matières) est remplacé par un enseignant par matière.
--    Ses cours sont transférés à l'enseignant de la matière concernée.
DO $$
DECLARE
  demo_id INTEGER;
  rec     RECORD;
  new_id  INTEGER;
  mat_id  INTEGER;
BEGIN
  SELECT id INTO demo_id FROM users WHERE email = 'prof.demo@copie.tn';
  IF demo_id IS NULL THEN
    RETURN;
  END IF;

  FOR rec IN
    SELECT * FROM (VALUES
      ('Prof Sciences physiques', 'prof.physique@copie.tn', 'Sciences physiques'),
      ('Prof SVT',                'prof.svt@copie.tn',      'Sciences de la vie et de la Terre'),
      ('Prof Informatique',       'prof.info@copie.tn',     'Informatique')
    ) AS t (nom, email, matiere)
  LOOP
    SELECT id INTO mat_id FROM matieres WHERE nom = rec.matiere;

    INSERT INTO users (nom, email, mot_de_passe, role, statut)
    VALUES (rec.nom, rec.email, crypt('Prof2026!', gen_salt('bf', 10)), 'enseignant', 'valide')
    ON CONFLICT (email) DO NOTHING;
    SELECT id INTO new_id FROM users WHERE email = rec.email;

    INSERT INTO enseignant_matieres (user_id, matiere_id) VALUES (new_id, mat_id) ON CONFLICT DO NOTHING;
    INSERT INTO enseignant_niveaux (user_id, niveau_code)
      SELECT new_id, code FROM niveaux WHERE code IN ('lycee_1', 'lycee_2', 'lycee_3', 'lycee_bac')
    ON CONFLICT DO NOTHING;

    UPDATE courses SET enseignant_id = new_id WHERE enseignant_id = demo_id AND matiere_id = mat_id;
    DELETE FROM enseignant_matieres WHERE user_id = demo_id AND matiere_id = mat_id;
  END LOOP;
END $$;

-- 2. Autres enseignants ayant plusieurs matières : on garde celle qui a le plus de cours.
--    Les cours des matières retirées sont dépubliés (rien n'est supprimé).
WITH nb AS (
  SELECT enseignant_id, matiere_id, COUNT(*) AS n FROM courses GROUP BY enseignant_id, matiere_id
),
classement AS (
  SELECT em.user_id, em.matiere_id,
         ROW_NUMBER() OVER (PARTITION BY em.user_id ORDER BY COALESCE(nb.n, 0) DESC, em.matiere_id) AS rang
  FROM enseignant_matieres em
  LEFT JOIN nb ON nb.enseignant_id = em.user_id AND nb.matiere_id = em.matiere_id
),
a_retirer AS (
  SELECT user_id, matiere_id FROM classement WHERE rang > 1
),
depublies AS (
  UPDATE courses c SET publie = FALSE, updated_at = NOW()
  FROM a_retirer r
  WHERE c.enseignant_id = r.user_id AND c.matiere_id = r.matiere_id
  RETURNING c.id
)
DELETE FROM enseignant_matieres em USING a_retirer r
WHERE em.user_id = r.user_id AND em.matiere_id = r.matiere_id;

-- 3. La règle est maintenant garantie par la base de données
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'enseignant_une_matiere') THEN
    ALTER TABLE enseignant_matieres ADD CONSTRAINT enseignant_une_matiere UNIQUE (user_id);
  END IF;
END $$;

-- Contrôle : une ligne par enseignant
SELECT u.nom, u.email, m.nom AS matiere
FROM enseignant_matieres em
JOIN users u ON u.id = em.user_id
JOIN matieres m ON m.id = em.matiere_id
ORDER BY u.nom;
