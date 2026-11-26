const router = require('express').Router();
const { verifyToken } = require('../middlewares/auth');
const { getStats } = require('../controllers/stats.controller');

router.get('/me', verifyToken, getStats);

module.exports = router;
