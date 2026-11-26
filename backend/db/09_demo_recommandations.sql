-- Données de démonstration (facultatif) pour le système de recommandation.
-- A executer APRES 05 et 08. Peut être relancé sans créer de doublons.
-- Crée 4 élèves de Bac (mot de passe : Eleve2026!), 4 cours de Bac et des inscriptions croisées.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

INSERT INTO users (nom, email, mot_de_passe, role, statut, niveau_code)
SELECT v.nom, v.email, crypt('Eleve2026!', gen_salt('bf', 10)), 'etudiant', 'valide', 'lycee_bac'
FROM (VALUES
  ('Amine Démo',   'amine.demo@copie.tn'),
  ('Sara Démo',    'sara.demo@copie.tn'),
  ('Yassine Démo', 'yassine.demo@copie.tn'),
  ('Nour Démo',    'nour.demo@copie.tn')
) AS v (nom, email)
ON CONFLICT (email) DO NOTHING;

WITH v (prof, titre, description, matiere, niveau) AS (VALUES
  ('prof.demo@copie.tn',     'Les suites numériques',
   'Suites arithmétiques et géométriques, sens de variation, limites et raisonnement par récurrence.',
   'Mathématiques', 'lycee_bac'),
  ('prof.physique@copie.tn', 'Les ondes mécaniques',
   'Propagation d’une onde, célérité, longueur d’onde et période : de la corde à la surface de l’eau.',
   'Sciences physiques', 'lycee_bac'),
  ('prof.svt@copie.tn',      'La génétique',
   'Gènes, chromosomes et transmission des caractères : lire et interpréter un arbre généalogique.',
   'Sciences de la vie et de la Terre', 'lycee_bac'),
  ('prof.info@copie.tn',     'Bases de données relationnelles',
   'Tables, clés primaires et étrangères, requêtes SQL : modéliser et interroger des données.',
   'Informatique', 'lycee_bac')
)
INSERT INTO courses (enseignant_id, matiere_id, niveau_code, titre, description, publie)
SELECT u.id, m.id, v.niveau, v.titre, v.description, TRUE
FROM v
JOIN users u ON u.email = v.prof
JOIN matieres m ON m.nom = v.matiere
WHERE NOT EXISTS (SELECT 1 FROM courses c WHERE c.titre = v.titre AND c.enseignant_id = u.id);

INSERT INTO resources (course_id, titre, type, url, position)
SELECT c.id, 'Article de référence', 'lien', r.url, 1
FROM (VALUES
  ('Les suites numériques',            'https://fr.wikipedia.org/wiki/Suite_(math%C3%A9matiques)'),
  ('Les ondes mécaniques',             'https://fr.wikipedia.org/wiki/Onde'),
  ('La génétique',                     'https://fr.wikipedia.org/wiki/G%C3%A9n%C3%A9tique'),
  ('Bases de données relationnelles',  'https://fr.wikipedia.org/wiki/Base_de_donn%C3%A9es_relationnelle')
) AS r (cours, url)
JOIN courses c ON c.titre = r.cours
WHERE NOT EXISTS (SELECT 1 FROM resources x WHERE x.course_id = c.id AND x.url = r.url);

INSERT INTO enrollments (user_id, course_id)
SELECT u.id, c.id
FROM (VALUES
  ('eleve.demo@copie.tn',   'Les fonctions : étude et représentation'),
  ('amine.demo@copie.tn',   'Les fonctions : étude et représentation'),
  ('amine.demo@copie.tn',   'Les suites numériques'),
  ('amine.demo@copie.tn',   'Les ondes mécaniques'),
  ('sara.demo@copie.tn',    'Les fonctions : étude et représentation'),
  ('sara.demo@copie.tn',    'Les suites numériques'),
  ('sara.demo@copie.tn',    'La génétique'),
  ('yassine.demo@copie.tn', 'Les fonctions : étude et représentation'),
  ('yassine.demo@copie.tn', 'Les ondes mécaniques'),
  ('yassine.demo@copie.tn', 'Bases de données relationnelles'),
  ('nour.demo@copie.tn',    'Les suites numériques'),
  ('nour.demo@copie.tn',    'La génétique')
) AS v (email, titre)
JOIN users u ON u.email = v.email
JOIN courses c ON c.titre = v.titre
ON CONFLICT DO NOTHING;

SELECT c.titre, COUNT(e.user_id) AS inscrits
FROM courses c LEFT JOIN enrollments e ON e.course_id = c.id
WHERE c.niveau_code = 'lycee_bac' GROUP BY c.titre ORDER BY inscrits DESC;
