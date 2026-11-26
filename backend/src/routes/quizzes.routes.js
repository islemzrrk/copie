const router = require('express').Router();
const { verifyToken, requireRole } = require('../middlewares/auth');
const q = require('../controllers/quizzes.controller');

router.use(verifyToken);

router.get('/', requireRole('enseignant', 'etudiant'), q.listQuizzes);
router.post('/generate', requireRole('enseignant'), q.generate);

router.get('/:id', requireRole('enseignant', 'etudiant'), q.getQuiz);
router.put('/:id', requireRole('enseignant'), q.updateQuiz);
router.patch('/:id/publication', requireRole('enseignant'), q.setPublication);
router.delete('/:id', requireRole('enseignant'), q.deleteQuiz);

router.put('/:id/questions/:questionId', requireRole('enseignant'), q.updateQuestion);
router.delete('/:id/questions/:questionId', requireRole('enseignant'), q.deleteQuestion);

router.post('/:id/start', requireRole('etudiant'), q.startQuiz);
router.post('/:id/attempts/:attemptId/submit', requireRole('etudiant'), q.submitAttempt);

module.exports = router;
