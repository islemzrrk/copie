-- Sprint 2 : cours, ressources et inscriptions.
-- A executer dans la base quiz_platform (peut être relancé sans risque).

CREATE TABLE IF NOT EXISTS courses (
  id             INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  enseignant_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  matiere_id     INTEGER NOT NULL REFERENCES matieres(id),
  niveau_code    VARCHAR(20) NOT NULL REFERENCES niveaux(code),
  titre          VARCHAR(150) NOT NULL,
  description    TEXT NOT NULL DEFAULT '',
  publie         BOOLEAN NOT NULL DEFAULT FALSE,
  created_at     TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_courses_catalogue  ON courses (publie, niveau_code, matiere_id);
CREATE INDEX IF NOT EXISTS idx_courses_enseignant ON courses (enseignant_id);

CREATE TABLE IF NOT EXISTS resources (
  id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  course_id   INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  titre       VARCHAR(150) NOT NULL,
  type        VARCHAR(10)  NOT NULL CHECK (type IN ('pdf', 'video', 'lien')),
  url         TEXT NOT NULL,
  position    INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_resources_course ON resources (course_id, position);

CREATE TABLE IF NOT EXISTS enrollments (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id   INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  created_at  TIMESTAMP NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, course_id)
);
