const path = require('path');
const pool = require('../config/db');
const storage = require('../lib/storage');
const { extractText, EXTRACTABLE } = require('../lib/extractText');
const { generateQuestions } = require('../lib/generator');
const { buildQuestion, isCorrect } = require('../lib/grading');

const serverError = (res, err) => {
  console.error(err);
  return res.status(500).json({ message: 'Erreur serveur.' });
};

const parseId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const clamp = (value, min, max, fallback) => {
  const n = Number(value);
  return Number.isInteger(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

// ---------- Acces ----------

async function loadCourse(courseId, userId) {
  const result = await pool.query(
    `SELECT c.id, c.titre, c.description, c.enseignant_id, c.publie,
            m.nom AS matiere, n.libelle AS niveau,
            EXISTS (SELECT 1 FROM enrollments e WHERE e.course_id = c.id AND e.user_id = $2) AS inscrit
     FROM courses c JOIN matieres m ON m.id = c.matiere_id JOIN niveaux n ON n.code = c.niveau_code
     WHERE c.id = $1`,
    [courseId, userId]
  );
  return result.rows[0] || null;
}

async function loadQuiz(quizId, userId) {
  const result = await pool.query(
    `SELECT q.*, c.enseignant_id, c.publie AS cours_publie, c.titre AS cours_titre,
            EXISTS (SELECT 1 FROM enrollments e WHERE e.course_id = c.id AND e.user_id = $2) AS inscrit
     FROM quizzes q JOIN courses c ON c.id = q.course_id WHERE q.id = $1`,
    [quizId, userId]
  );
  return result.rows[0] || null;
}

// Quiz appartenant a l'enseignant connecte (ou reponse d'erreur deja envoyee).
async function ownedQuiz(req, res) {
  const quizId = parseId(req.params.id);
  if (!quizId) {
    res.status(400).json({ message: 'Identifiant invalide.' });
    return null;
  }
  const quiz = await loadQuiz(quizId, req.user.id);
  if (!quiz) {
    res.status(404).json({ message: 'Quiz introuvable.' });
    return null;
  }
  if (quiz.enseignant_id !== req.user.id) {
    res.status(403).json({ message: 'Ce quiz ne vous appartient pas.' });
    return null;
  }
  return quiz;
}

// Quiz publie, dans un cours publie auquel l'eleve est inscrit.
async function playableQuiz(req, res) {
  const quizId = parseId(req.params.id);
  if (!quizId) {
    res.status(400).json({ message: 'Identifiant invalide.' });
    return null;
  }
  const quiz = await loadQuiz(quizId, req.user.id);
  if (!quiz || !quiz.publie || !quiz.cours_publie) {
    res.status(404).json({ message: 'Quiz introuvable.' });
    return null;
  }
  if (!quiz.inscrit) {
    res.status(403).json({ message: 'Inscrivez-vous au cours pour passer ce quiz.' });
    return null;
  }
  return quiz;
}

async function questionsOf(quizId) {
  const result = await pool.query(
    'SELECT id, type, enonce, options, bonnes, explication FROM quiz_questions WHERE quiz_id = $1 ORDER BY position, id',
    [quizId]
  );
  return result.rows;
}

async function fullQuiz(quizId) {
  const quiz = await pool.query(
    `SELECT q.id, q.course_id, q.titre, q.duree_minutes, q.max_tentatives, q.publie, q.genere, c.titre AS cours_titre
     FROM quizzes q JOIN courses c ON c.id = q.course_id WHERE q.id = $1`,
    [quizId]
  );
  return { ...quiz.rows[0], questions: await questionsOf(quizId) };
}

// ---------- Enseignant ----------

// POST /api/quizzes/generate  { course_id, nb_questions?, titre?, duree_minutes? }
async function generate(req, res) {
  try {
    const courseId = parseId(req.body?.course_id);
    if (!courseId) return res.status(400).json({ message: 'Cours invalide.' });

    const course = await loadCourse(courseId, req.user.id);
    if (!course) return res.status(404).json({ message: 'Cours introuvable.' });
    if (course.enseignant_id !== req.user.id) return res.status(403).json({ message: 'Ce cours ne vous appartient pas.' });

    const count = clamp(req.body.nb_questions, 3, 15, 8);
    const duree = clamp(req.body.duree_minutes, 1, 180, 10);
    const titre = (typeof req.body.titre === 'string' && req.body.titre.trim().slice(0, 150)) || `Quiz : ${course.titre}`.slice(0, 150);

    // Texte du cours : description + fichiers lisibles (PDF, Word .docx, texte)
    const files = await pool.query(
      `SELECT titre, fichier_chemin, stockage FROM resources
       WHERE course_id = $1 AND fichier_chemin IS NOT NULL ORDER BY position, id`,
      [courseId]
    );
    const chunks = [course.description];
    for (const f of files.rows) {
      const ext = path.extname(f.fichier_chemin).toLowerCase();
      if (!EXTRACTABLE.includes(ext)) continue;
      try {
        const content = await extractText(await storage.read(f.fichier_chemin, f.stockage), ext);
        if (content && content.trim()) chunks.push(content);
      } catch (err) {
        console.error(`Lecture impossible de « ${f.titre} » :`, err.message);
      }
    }
    const text = chunks.join('\n\n').replace(/\s+/g, ' ').trim().slice(0, 15000);
    if (text.length < 300) {
      return res.status(400).json({
        message:
          'Le cours ne contient pas assez de texte. Ajoutez un fichier PDF, Word (.docx) ou texte contenant du texte sélectionnable (un PDF scanné en image ne peut pas être lu).',
      });
    }

    const result = await generateQuestions(text, count, { matiere: course.matiere, niveau: course.niveau });
    if (result.questions.length === 0) {
      return res.status(422).json({ message: 'Impossible de générer des questions à partir de ce texte. Ajoutez un cours plus détaillé.' });
    }

    const client = await pool.connect();
    let quizId;
    try {
      await client.query('BEGIN');
      const inserted = await client.query(
        `INSERT INTO quizzes (course_id, titre, duree_minutes, genere) VALUES ($1, $2, $3, TRUE) RETURNING id`,
        [courseId, titre, duree]
      );
      quizId = inserted.rows[0].id;
      for (const [index, q] of result.questions.entries()) {
        await client.query(
          `INSERT INTO quiz_questions (quiz_id, position, type, enonce, options, bonnes, explication)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [quizId, index + 1, q.type, q.enonce, q.options ? JSON.stringify(q.options) : null, JSON.stringify(q.bonnes), q.explication]
        );
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    return res.status(201).json({ ...(await fullQuiz(quizId)), source: result.source, avertissement: result.warning });
  } catch (err) {
    return serverError(res, err);
  }
}

// GET /api/quizzes?course=ID
async function listQuizzes(req, res) {
  try {
    const courseId = parseId(req.query.course);
    if (!courseId) return res.status(400).json({ message: 'Cours invalide.' });
    const course = await loadCourse(courseId, req.user.id);
    if (!course) return res.status(404).json({ message: 'Cours introuvable.' });

    const owner = course.enseignant_id === req.user.id;
    if (!owner && req.user.role !== 'etudiant') return res.status(403).json({ message: 'Accès refusé.' });
    if (!owner && (!course.publie || !course.inscrit)) {
      return res.status(403).json({ message: 'Inscrivez-vous au cours pour accéder à ses quiz.' });
    }

    const result = await pool.query(
      `SELECT q.id, q.titre, q.duree_minutes, q.max_tentatives, q.publie, q.genere,
              (SELECT COUNT(*)::int FROM quiz_questions k WHERE k.quiz_id = q.id) AS nb_questions,
              (SELECT COUNT(*)::int FROM quiz_attempts a WHERE a.quiz_id = q.id AND a.user_id = $2 AND a.fin IS NOT NULL) AS tentatives_utilisees,
              (SELECT MAX(a.score) FROM quiz_attempts a WHERE a.quiz_id = q.id AND a.user_id = $2 AND a.fin IS NOT NULL) AS meilleur_score
       FROM quizzes q
       WHERE q.course_id = $1 ${owner ? '' : 'AND q.publie = TRUE'}
       ORDER BY q.created_at DESC`,
      [courseId, req.user.id]
    );
    return res.json({ quizzes: result.rows });
  } catch (err) {
    return serverError(res, err);
  }
}

// GET /api/quizzes/:id
// Enseignant : quiz complet avec les bonnes reponses. Eleve : infos et historique de ses tentatives.
async function getQuiz(req, res) {
  try {
    if (req.user.role === 'enseignant') {
      const quiz = await ownedQuiz(req, res);
      if (!quiz) return null;
      return res.json(await fullQuiz(quiz.id));
    }
    if (req.user.role !== 'etudiant') return res.status(403).json({ message: 'Accès refusé.' });

    const quiz = await playableQuiz(req, res);
    if (!quiz) return null;
    const [count, attempts] = await Promise.all([
      pool.query('SELECT COUNT(*)::int AS n FROM quiz_questions WHERE quiz_id = $1', [quiz.id]),
      pool.query(
        `SELECT id, score, total, fin, hors_delai FROM quiz_attempts
         WHERE quiz_id = $1 AND user_id = $2 AND fin IS NOT NULL ORDER BY fin DESC`,
        [quiz.id, req.user.id]
      ),
    ]);
    const restantes = quiz.max_tentatives === 0 ? null : Math.max(0, quiz.max_tentatives - attempts.rowCount);
    return res.json({
      id: quiz.id, titre: quiz.titre, duree_minutes: quiz.duree_minutes, max_tentatives: quiz.max_tentatives,
      nb_questions: count.rows[0].n, course: { id: quiz.course_id, titre: quiz.cours_titre },
      tentatives: attempts.rows, restantes,
    });
  } catch (err) {
    return serverError(res, err);
  }
}

// PUT /api/quizzes/:id  { titre, duree_minutes, max_tentatives }
async function updateQuiz(req, res) {
  try {
    const quiz = await ownedQuiz(req, res);
    if (!quiz) return null;
    const titre = typeof req.body?.titre === 'string' ? req.body.titre.trim() : '';
    const duree = Number(req.body?.duree_minutes);
    const tentatives = Number(req.body?.max_tentatives);

    if (titre.length < 3 || titre.length > 150) return res.status(400).json({ message: 'Le titre doit contenir entre 3 et 150 caractères.' });
    if (!Number.isInteger(duree) || duree < 1 || duree > 180) return res.status(400).json({ message: 'La durée doit être comprise entre 1 et 180 minutes.' });
    if (!Number.isInteger(tentatives) || tentatives < 0 || tentatives > 20) return res.status(400).json({ message: 'Le nombre de tentatives doit être compris entre 0 (illimité) et 20.' });

    await pool.query(
      'UPDATE quizzes SET titre = $1, duree_minutes = $2, max_tentatives = $3, updated_at = NOW() WHERE id = $4',
      [titre, duree, tentatives, quiz.id]
    );
    return res.json(await fullQuiz(quiz.id));
  } catch (err) {
    return serverError(res, err);
  }
}

// PATCH /api/quizzes/:id/publication  { publie }
async function setPublication(req, res) {
  try {
    const quiz = await ownedQuiz(req, res);
    if (!quiz) return null;
    if (typeof req.body?.publie !== 'boolean') return res.status(400).json({ message: 'Le champ « publie » doit être vrai ou faux.' });
    if (req.body.publie) {
      const count = await pool.query('SELECT COUNT(*)::int AS n FROM quiz_questions WHERE quiz_id = $1', [quiz.id]);
      if (count.rows[0].n === 0) return res.status(400).json({ message: 'Ajoutez au moins une question avant de publier.' });
    }
    await pool.query('UPDATE quizzes SET publie = $1, updated_at = NOW() WHERE id = $2', [req.body.publie, quiz.id]);
    return res.json(await fullQuiz(quiz.id));
  } catch (err) {
    return serverError(res, err);
  }
}

// DELETE /api/quizzes/:id
async function deleteQuiz(req, res) {
  try {
    const quiz = await ownedQuiz(req, res);
    if (!quiz) return null;
    await pool.query('DELETE FROM quizzes WHERE id = $1', [quiz.id]);
    return res.status(204).end();
  } catch (err) {
    return serverError(res, err);
  }
}

// PUT /api/quizzes/:id/questions/:questionId  { enonce, explication, options?, bonnes }
async function updateQuestion(req, res) {
  try {
    const quiz = await ownedQuiz(req, res);
    if (!quiz) return null;
    const questionId = parseId(req.params.questionId);
    if (!questionId) return res.status(400).json({ message: 'Identifiant invalide.' });

    const existing = await pool.query('SELECT id, type FROM quiz_questions WHERE id = $1 AND quiz_id = $2', [questionId, quiz.id]);
    if (existing.rowCount === 0) return res.status(404).json({ message: 'Question introuvable.' });

    // Le type d'une question ne change pas.
    const built = buildQuestion({ ...req.body, type: existing.rows[0].type });
    if (built.error) return res.status(400).json({ message: built.error });

    const result = await pool.query(
      `UPDATE quiz_questions SET enonce = $1, options = $2, bonnes = $3, explication = $4
       WHERE id = $5 RETURNING id, type, enonce, options, bonnes, explication`,
      [built.enonce, built.options ? JSON.stringify(built.options) : null, JSON.stringify(built.bonnes), built.explication, questionId]
    );
    await pool.query('UPDATE quizzes SET updated_at = NOW() WHERE id = $1', [quiz.id]);
    return res.json(result.rows[0]);
  } catch (err) {
    return serverError(res, err);
  }
}

// DELETE /api/quizzes/:id/questions/:questionId
async function deleteQuestion(req, res) {
  try {
    const quiz = await ownedQuiz(req, res);
    if (!quiz) return null;
    const questionId = parseId(req.params.questionId);
    if (!questionId) return res.status(400).json({ message: 'Identifiant invalide.' });
    const result = await pool.query('DELETE FROM quiz_questions WHERE id = $1 AND quiz_id = $2', [questionId, quiz.id]);
    if (result.rowCount === 0) return res.status(404).json({ message: 'Question introuvable.' });

    // Un quiz publie doit garder au moins une question.
    const left = await pool.query('SELECT COUNT(*)::int AS n FROM quiz_questions WHERE quiz_id = $1', [quiz.id]);
    if (left.rows[0].n === 0) await pool.query('UPDATE quizzes SET publie = FALSE WHERE id = $1', [quiz.id]);
    return res.status(204).end();
  } catch (err) {
    return serverError(res, err);
  }
}

// ---------- Eleve ----------

// POST /api/quizzes/:id/start : demarre (ou reprend) une tentative ; les reponses ne sont pas envoyees.
async function startQuiz(req, res) {
  try {
    const quiz = await playableQuiz(req, res);
    if (!quiz) return null;

    const finished = await pool.query(
      'SELECT COUNT(*)::int AS n FROM quiz_attempts WHERE quiz_id = $1 AND user_id = $2 AND fin IS NOT NULL',
      [quiz.id, req.user.id]
    );
    let used = finished.rows[0].n;
    const questions = await questionsOf(quiz.id);

    // Tentative deja commencee ?
    let attempt = (
      await pool.query(
        `SELECT id, debut, EXTRACT(EPOCH FROM (NOW() - debut))::int AS ecoule
         FROM quiz_attempts WHERE quiz_id = $1 AND user_id = $2 AND fin IS NULL
         ORDER BY debut DESC LIMIT 1`,
        [quiz.id, req.user.id]
      )
    ).rows[0];

    // Tentative abandonnee et expiree : on la cloture avec la note 0.
    if (attempt && attempt.ecoule > quiz.duree_minutes * 60 + 60) {
      await pool.query(
        `UPDATE quiz_attempts SET fin = NOW(), score = 0, total = $2, hors_delai = TRUE, reponses = '{}'::jsonb WHERE id = $1`,
        [attempt.id, questions.length]
      );
      used += 1;
      attempt = null;
    }

    if (!attempt) {
      if (quiz.max_tentatives > 0 && used >= quiz.max_tentatives) {
        return res.status(403).json({ message: 'Nombre maximal de tentatives atteint pour ce quiz.' });
      }
      attempt = (
        await pool.query('INSERT INTO quiz_attempts (quiz_id, user_id) VALUES ($1, $2) RETURNING id, debut, 0 AS ecoule', [quiz.id, req.user.id])
      ).rows[0];
    }

    return res.json({
      attempt_id: attempt.id,
      duree_secondes: quiz.duree_minutes * 60,
      ecoule_secondes: Math.max(0, Number(attempt.ecoule)),
      questions: questions.map(({ id, type, enonce, options }) => ({ id, type, enonce, options })),
    });
  } catch (err) {
    return serverError(res, err);
  }
}

// POST /api/quizzes/:id/attempts/:attemptId/submit  { reponses: { [questionId]: valeur } }
async function submitAttempt(req, res) {
  try {
    const quiz = await playableQuiz(req, res);
    if (!quiz) return null;
    const attemptId = parseId(req.params.attemptId);
    if (!attemptId) return res.status(400).json({ message: 'Identifiant invalide.' });

    const attempt = (
      await pool.query(
        `SELECT id, fin, EXTRACT(EPOCH FROM (NOW() - debut))::int AS ecoule
         FROM quiz_attempts WHERE id = $1 AND quiz_id = $2 AND user_id = $3`,
        [attemptId, quiz.id, req.user.id]
      )
    ).rows[0];
    if (!attempt) return res.status(404).json({ message: 'Tentative introuvable.' });
    if (attempt.fin) return res.status(409).json({ message: 'Cette tentative est déjà rendue.' });

    const given = req.body?.reponses && typeof req.body.reponses === 'object' ? req.body.reponses : {};
    const questions = await questionsOf(quiz.id);
    const answers = {};
    let score = 0;
    const corrections = questions.map((q) => {
      const donnee = given[q.id] ?? null;
      const correct = isCorrect(q, donnee);
      if (correct) score += 1;
      answers[q.id] = donnee;
      return { id: q.id, type: q.type, enonce: q.enonce, options: q.options, bonnes: q.bonnes, explication: q.explication, donnee, correct };
    });

    const horsDelai = attempt.ecoule > quiz.duree_minutes * 60 + 30;
    await pool.query(
      `UPDATE quiz_attempts SET fin = NOW(), score = $1, total = $2, hors_delai = $3, reponses = $4 WHERE id = $5`,
      [score, questions.length, horsDelai, JSON.stringify(answers), attempt.id]
    );
    return res.json({ score, total: questions.length, hors_delai: horsDelai, corrections });
  } catch (err) {
    return serverError(res, err);
  }
}

module.exports = {
  generate, listQuizzes, getQuiz, updateQuiz, setPublication, deleteQuiz,
  updateQuestion, deleteQuestion, startQuiz, submitAttempt,
};
