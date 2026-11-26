const router = require('express').Router();
const { verifyToken, requireRole } = require('../middlewares/auth');
const { receiveAttestation } = require('../middlewares/upload');
const { getMe, updateMe, updateEnseignement, uploadAttestation, downloadAttestation } = require('../controllers/users.controller');

router.get('/me', verifyToken, getMe);
router.put('/me', verifyToken, updateMe);
router.put('/me/enseignement', verifyToken, requireRole('enseignant'), updateEnseignement);
router.post('/me/attestation', verifyToken, requireRole('enseignant'), receiveAttestation, uploadAttestation);
router.get('/me/attestation', verifyToken, requireRole('enseignant'), downloadAttestation);

module.exports = router;
