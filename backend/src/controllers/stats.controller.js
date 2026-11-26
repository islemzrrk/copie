const pool = require('../config/db');
const stats = require('../lib/stats');

// ---------- Eleve ----------
async function studentStats(userId) {
  const [attemptsResult, coursesResult, todoResult] = await Promise.all([
    pool.query(
      `SELECT a.id, a.score, a.total, a.fin, q.titre AS quiz, c.titre AS cours, m.nom AS matiere
       FROM quiz_attempts a
       JOIN quizzes q ON q.id = a.quiz_id
       JOIN courses c ON c.id = q.course_id
       JOIN matieres m ON m.id = c.matiere_id
       WHERE a.user_id = $1 AND a.fin IS NOT NULL ORDER BY a.fin ASC`,
      [userId]
    ),
    pool.query(
      `SELECT COUNT(*)::int AS n FROM enrollments e JOIN courses c ON c.id = e.course_id
       WHERE e.user_id = $1 AND c.publie = TRUE`,
      [userId]
    ),
    pool.query(
      `SELECT COUNT(*)::int AS n FROM quizzes q
       JOIN courses c ON c.id = q.course_id
       JOIN enrollments e ON e.course_id = c.id AND e.user_id = $1
       WHERE q.publie = TRUE AND c.publie = TRUE
         AND NOT EXISTS (SELECT 1 FROM quiz_attempts a WHERE a.quiz_id = q.id AND a.user_id = $1 AND a.fin IS NOT NULL)`,
      [userId]
    ),
  ]);
  const attempts = attemptsResult.rows;
  const best = attempts.reduce((m, a) => Math.max(m, a.total > 0 ? a.score / a.total : 0), 0);

  return {
    role: 'etudiant',
    resume: {
      cours_suivis: coursesResult.rows[0].n,
      tentatives: attempts.length,
      moyenne_pct: stats.meanPct(attempts),
      meilleur_pct: attempts.length ? Math.round(best * 100) : null,
      quiz_a_passer: todoResult.rows[0].n,
    },
    par_matiere: stats.byMatiere(attempts),
    evolution: stats.evolution(attempts),
    dernieres: attempts.slice(-5).reverse().map((a) => ({
      quiz: a.quiz, cours: a.cours, score: a.score, total: a.total, date: a.fin,
    })),
  };
}

// ---------- Enseignant ----------
async function teacherStats(userId) {
  const [courses, quizzes, attemptsResult, questionsResult, students] = await Promise.all([
    pool.query(
      `SELECT c.id, c.titre, c.publie,
              (SELECT COUNT(*)::int FROM enrollments e WHERE e.course_id = c.id) AS inscrits
       FROM courses c WHERE c.enseignant_id = $1 ORDER BY inscrits DESC, c.id`,
      [userId]
    ),
    pool.query(
      `SELECT q.id, q.titre, c.titre AS cours FROM quizzes q JOIN courses c ON c.id = q.course_id
       WHERE c.enseignant_id = $1`,
      [userId]
    ),
    pool.query(
      `SELECT a.quiz_id, a.user_id, a.score, a.total, a.fin, a.reponses
       FROM quiz_attempts a
       JOIN quizzes q ON q.id = a.quiz_id
       JOIN courses c ON c.id = q.course_id
       WHERE c.enseignant_id = $1 AND a.fin IS NOT NULL
       ORDER BY a.fin DESC LIMIT 3000`,
      [userId]
    ),
    pool.query(
      `SELECT k.id, k.quiz_id, k.enonce, k.type, k.bonnes, q.titre AS quiz
       FROM quiz_questions k
       JOIN quizzes q ON q.id = k.quiz_id
       JOIN courses c ON c.id = q.course_id
       WHERE c.enseignant_id = $1`,
      [userId]
    ),
    pool.query(
      `SELECT COUNT(DISTINCT e.user_id)::int AS n FROM enrollments e
       JOIN courses c ON c.id = e.course_id WHERE c.enseignant_id = $1`,
      [userId]
    ),
  ]);
  const attempts = attemptsResult.rows;

  return {
    role: 'enseignant',
    resume: {
      cours: courses.rowCount,
      cours_publies: courses.rows.filter((c) => c.publie).length,
      eleves: students.rows[0].n,
      quiz: quizzes.rowCount,
      tentatives: attempts.length,
      moyenne_pct: stats.meanPct(attempts),
      taux_reussite_pct: stats.successPct(attempts),
    },
    par_cours: courses.rows.slice(0, 8),
    par_quiz: stats.perQuiz(quizzes.rows, attempts),
    distribution: stats.distribution(attempts),
    activite: stats.lastDays(attempts.map((a) => a.fin)),
    questions_difficiles: stats.hardQuestions(questionsResult.rows, attempts),
  };
}

// ---------- Administrateur ----------
async function adminStats() {
  const [users, courses, quizzes, attempts, enrollments, recentAttempts, recentEnrollments, top, perMatiere, missing] = await Promise.all([
    pool.query('SELECT role, statut, COUNT(*)::int AS n FROM users GROUP BY role, statut'),
    pool.query('SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE publie)::int AS publies FROM courses'),
    pool.query('SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE publie)::int AS publies FROM quizzes'),
    pool.query('SELECT COUNT(*)::int AS total, AVG(score::float / NULLIF(total, 0)) AS moyenne FROM quiz_attempts WHERE fin IS NOT NULL'),
    pool.query('SELECT COUNT(*)::int AS total FROM enrollments'),
    pool.query(`SELECT fin FROM quiz_attempts WHERE fin >= NOW() - INTERVAL '14 days'`),
    pool.query(`SELECT created_at FROM enrollments WHERE created_at >= NOW() - INTERVAL '14 days'`),
    pool.query(
      `SELECT c.titre, m.nom AS matiere, COUNT(e.user_id)::int AS inscrits
       FROM courses c JOIN matieres m ON m.id = c.matiere_id LEFT JOIN enrollments e ON e.course_id = c.id
       WHERE c.publie = TRUE GROUP BY c.id, m.nom ORDER BY inscrits DESC, c.id LIMIT 5`
    ),
    pool.query(
      `SELECT m.nom AS matiere, COUNT(*)::int AS n FROM courses c JOIN matieres m ON m.id = c.matiere_id
       WHERE c.publie = TRUE GROUP BY m.nom ORDER BY n DESC`
    ),
    pool.query(`SELECT COUNT(*)::int AS n FROM users WHERE role = 'enseignant' AND attestation_cle IS NULL`),
  ]);

  const byRole = (role) => {
    const row = { total: 0, valide: 0, en_attente: 0, refuse: 0 };
    users.rows.filter((u) => u.role === role).forEach((u) => { row[u.statut] = u.n; row.total += u.n; });
    return row;
  };

  return {
    role: 'admin',
    utilisateurs: { etudiants: byRole('etudiant'), enseignants: byRole('enseignant') },
    cours: courses.rows[0],
    quiz: quizzes.rows[0],
    tentatives: { total: attempts.rows[0].total, moyenne_pct: attempts.rows[0].moyenne === null ? null : Math.round(attempts.rows[0].moyenne * 100) },
    inscriptions: enrollments.rows[0].total,
    activite_tentatives: stats.lastDays(recentAttempts.rows.map((r) => r.fin)),
    activite_inscriptions: stats.lastDays(recentEnrollments.rows.map((r) => r.created_at)),
    top_cours: top.rows,
    cours_par_matiere: perMatiere.rows,
    enseignants_sans_attestation: missing.rows[0].n,
  };
}

// GET /api/stats/me : tableau de bord adapte au role
async function getStats(req, res) {
  try {
    const data =
      req.user.role === 'etudiant' ? await studentStats(req.user.id)
        : req.user.role === 'enseignant' ? await teacherStats(req.user.id)
          : await adminStats();
    return res.json(data);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur.' });
  }
}

module.exports = { getStats };
