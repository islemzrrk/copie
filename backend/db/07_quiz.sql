-- Sprint 3 : quiz générés à partir des cours, tentatives et corrections.
-- A executer dans la base quiz_platform (peut être relancé sans risque).

CREATE TABLE IF NOT EXISTS quizzes (
  id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  course_id       INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  titre           VARCHAR(150) NOT NULL,
  duree_minutes   INTEGER NOT NULL DEFAULT 10 CHECK (duree_minutes BETWEEN 1 AND 180),
  max_tentatives  INTEGER NOT NULL DEFAULT 3 CHECK (max_tentatives BETWEEN 0 AND 20), -- 0 = illimité
  publie          BOOLEAN NOT NULL DEFAULT FALSE,
  genere          BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_quizzes_course ON quizzes (course_id);

-- options : [{id, label}] (null pour une réponse courte)
-- bonnes  : identifiants des bonnes options, ou réponses acceptées pour une réponse courte
CREATE TABLE IF NOT EXISTS quiz_questions (
  id           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  quiz_id      INTEGER NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  position     INTEGER NOT NULL,
  type         VARCHAR(10) NOT NULL CHECK (type IN ('single', 'multiple', 'boolean', 'short')),
  enonce       TEXT NOT NULL,
  options      JSONB,
  bonnes       JSONB NOT NULL,
  explication  TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_questions_quiz ON quiz_questions (quiz_id, position);

CREATE TABLE IF NOT EXISTS quiz_attempts (
  id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  quiz_id     INTEGER NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  debut       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fin         TIMESTAMPTZ,
  score       INTEGER,
  total       INTEGER,
  hors_delai  BOOLEAN NOT NULL DEFAULT FALSE,
  reponses    JSONB
);
CREATE INDEX IF NOT EXISTS idx_attempts_user ON quiz_attempts (user_id, quiz_id);
