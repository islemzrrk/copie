-- Données de démonstration (facultatif) : un enseignant, un élève et quelques cours.
-- Comptes créés :
--   prof.demo@copie.tn  / Prof2026!   (enseignant)
--   eleve.demo@copie.tn / Eleve2026!  (élève, Bac)
-- A executer APRES 02, 03 et 04. Peut être relancé sans créer de doublons.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

INSERT INTO users (nom, email, mot_de_passe, role, statut)
VALUES ('Prof Démo', 'prof.demo@copie.tn', crypt('Prof2026!', gen_salt('bf', 10)), 'enseignant', 'valide')
ON CONFLICT (email) DO NOTHING;

INSERT INTO users (nom, email, mot_de_passe, role, statut, niveau_code)
VALUES ('Élève Démo', 'eleve.demo@copie.tn', crypt('Eleve2026!', gen_salt('bf', 10)), 'etudiant', 'valide', 'lycee_bac')
ON CONFLICT (email) DO NOTHING;

INSERT INTO enseignant_matieres (user_id, matiere_id)
SELECT u.id, m.id FROM users u CROSS JOIN matieres m
WHERE u.email = 'prof.demo@copie.tn'
  AND m.nom IN ('Mathématiques', 'Sciences physiques', 'Sciences de la vie et de la Terre', 'Informatique')
ON CONFLICT DO NOTHING;

INSERT INTO enseignant_niveaux (user_id, niveau_code)
SELECT u.id, n.code FROM users u CROSS JOIN niveaux n
WHERE u.email = 'prof.demo@copie.tn' AND n.code IN ('lycee_1', 'lycee_2', 'lycee_3', 'lycee_bac')
ON CONFLICT DO NOTHING;

WITH prof AS (SELECT id FROM users WHERE email = 'prof.demo@copie.tn'),
v (titre, description, matiere, niveau, publie) AS (VALUES
  ('Les fonctions : étude et représentation',
   'Domaine de définition, variations, limites et courbe représentative : la méthode complète pour étudier une fonction.',
   'Mathématiques', 'lycee_bac', TRUE),
  ('Géométrie : le théorème de Pythagore',
   'Énoncé, démonstration et applications : calculer une longueur dans un triangle rectangle.',
   'Mathématiques', 'lycee_1', TRUE),
  ('La loi d’Ohm',
   'Relation entre tension, intensité et résistance, avec des exercices d’application sur les circuits simples.',
   'Sciences physiques', 'lycee_2', TRUE),
  ('La photosynthèse',
   'Comment les plantes vertes produisent leur matière organique à partir de la lumière, de l’eau et du dioxyde de carbone.',
   'Sciences de la vie et de la Terre', 'lycee_1', TRUE),
  ('Introduction aux algorithmes',
   'Qu’est-ce qu’un algorithme ? Variables, conditions et boucles, avec des exemples pas à pas.',
   'Informatique', 'lycee_3', TRUE),
  ('Statistiques : cours en préparation',
   'Brouillon : ce cours n’est pas encore visible par les élèves.',
   'Mathématiques', 'lycee_bac', FALSE)
)
INSERT INTO courses (enseignant_id, matiere_id, niveau_code, titre, description, publie)
SELECT prof.id, m.id, v.niveau, v.titre, v.description, v.publie
FROM v CROSS JOIN prof JOIN matieres m ON m.nom = v.matiere
WHERE NOT EXISTS (SELECT 1 FROM courses c WHERE c.titre = v.titre AND c.enseignant_id = prof.id);

INSERT INTO resources (course_id, titre, type, url, position)
SELECT c.id, r.titre, 'lien', r.url, 1
FROM (VALUES
  ('Les fonctions : étude et représentation', 'Article de référence', 'https://fr.wikipedia.org/wiki/Fonction_(math%C3%A9matiques)'),
  ('Géométrie : le théorème de Pythagore',    'Article de référence', 'https://fr.wikipedia.org/wiki/Th%C3%A9or%C3%A8me_de_Pythagore'),
  ('La loi d’Ohm',                            'Article de référence', 'https://fr.wikipedia.org/wiki/Loi_d%27Ohm'),
  ('La photosynthèse',                        'Article de référence', 'https://fr.wikipedia.org/wiki/Photosynth%C3%A8se'),
  ('Introduction aux algorithmes',            'Article de référence', 'https://fr.wikipedia.org/wiki/Algorithme')
) AS r (cours, titre, url)
JOIN courses c ON c.titre = r.cours
WHERE NOT EXISTS (SELECT 1 FROM resources x WHERE x.course_id = c.id AND x.url = r.url);

SELECT c.titre, c.publie, n.libelle FROM courses c JOIN niveaux n ON n.code = c.niveau_code ORDER BY c.id;
