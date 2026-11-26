const router = require('express').Router();
const { verifyToken, requireRole } = require('../middlewares/auth');
const { getRecommendations } = require('../controllers/recommendations.controller');

router.get('/', verifyToken, requireRole('etudiant'), getRecommendations);

module.exports = router;
