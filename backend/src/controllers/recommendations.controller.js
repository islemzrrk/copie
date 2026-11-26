const pool = require('../config/db');
const { rankCourses, rankQuizzes } = require('../lib/recommend');

// GET /api/recommendations (eleve) : cours recommandes et quiz a passer ou a retravailler
async function getRecommendations(req, res) {
  try {
    const userId = req.user.id;
    const levelRow = await pool.query('SELECT niveau_code FROM users WHERE id = $1', [userId]);
    const niveau = levelRow.rows[0]?.niveau_code || null;

    const candidateParams = [userId];
    let levelFilter = '';
    if (niveau) {
      candidateParams.push(niveau);
      levelFilter = 'AND c.niveau_code = $2';
    }

    const [candidates, enrolled, rates, common, quizzes] = await Promise.all([
      // Cours publies de son niveau, auxquels il n'est pas encore inscrit
      pool.query(
        `SELECT c.id, c.titre, c.description, c.created_at,
                m.id AS matiere_id, m.nom AS matiere, n.libelle AS niveau, u.nom AS enseignant,
                (SELECT COUNT(*)::int FROM resources r WHERE r.course_id = c.id) AS nb_ressources,
                (SELECT COUNT(*)::int FROM enrollments e WHERE e.course_id = c.id) AS nb_inscrits,
                FALSE AS inscrit
         FROM courses c
         JOIN matieres m ON m.id = c.matiere_id
         JOIN niveaux n ON n.code = c.niveau_code
         JOIN users u ON u.id = c.enseignant_id
         WHERE c.publie = TRUE
           AND NOT EXISTS (SELECT 1 FROM enrollments e WHERE e.course_id = c.id AND e.user_id = $1)
           ${levelFilter}`,
        candidateParams
      ),
      // Matieres de ses cours
      pool.query(
        `SELECT c.matiere_id, COUNT(*)::int AS n
         FROM enrollments e JOIN courses c ON c.id = e.course_id
         WHERE e.user_id = $1 GROUP BY c.matiere_id`,
        [userId]
      ),
      // Son taux de reussite par matiere
      pool.query(
        `SELECT c.matiere_id, SUM(a.score)::float / NULLIF(SUM(a.total), 0) AS taux
         FROM quiz_attempts a
         JOIN quizzes q ON q.id = a.quiz_id
         JOIN courses c ON c.id = q.course_id
         WHERE a.user_id = $1 AND a.fin IS NOT NULL
         GROUP BY c.matiere_id`,
        [userId]
      ),
      // Filtrage collaboratif : autres cours des eleves inscrits aux memes cours que lui
      pool.query(
        `SELECT e2.course_id, COUNT(DISTINCT e1.user_id)::int AS n
         FROM enrollments mine
         JOIN enrollments e1 ON e1.course_id = mine.course_id AND e1.user_id <> mine.user_id
         JOIN enrollments e2 ON e2.user_id = e1.user_id AND e2.course_id <> mine.course_id
         WHERE mine.user_id = $1
         GROUP BY e2.course_id`,
        [userId]
      ),
      // Quiz publies de ses cours, avec son meilleur taux
      pool.query(
        `SELECT q.id, q.titre, q.max_tentatives, c.id AS course_id, c.titre AS cours,
                (SELECT COUNT(*)::int FROM quiz_questions k WHERE k.quiz_id = q.id) AS nb_questions,
                (SELECT COUNT(*)::int FROM quiz_attempts a WHERE a.quiz_id = q.id AND a.user_id = $1 AND a.fin IS NOT NULL) AS tentatives,
                (SELECT MAX(a.score::float / NULLIF(a.total, 0)) FROM quiz_attempts a
                  WHERE a.quiz_id = q.id AND a.user_id = $1 AND a.fin IS NOT NULL) AS meilleur_taux
         FROM quizzes q
         JOIN courses c ON c.id = q.course_id
         JOIN enrollments e ON e.course_id = c.id AND e.user_id = $1
         WHERE q.publie = TRUE AND c.publie = TRUE`,
        [userId]
      ),
    ]);

    const cours = rankCourses({
      candidates: candidates.rows,
      enrolledByMatiere: new Map(enrolled.rows.map((r) => [r.matiere_id, r.n])),
      rateByMatiere: new Map(rates.rows.filter((r) => r.taux !== null).map((r) => [r.matiere_id, r.taux])),
      coEnrolled: new Map(common.rows.map((r) => [r.course_id, r.n])),
    }).slice(0, 6);

    return res.json({ cours, quiz: rankQuizzes(quizzes.rows) });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur.' });
  }
}

module.exports = { getRecommendations };
