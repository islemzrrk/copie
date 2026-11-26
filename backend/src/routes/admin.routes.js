const router = require('express').Router();
const { verifyToken, requireRole } = require('../middlewares/auth');
const { listUsers, setStatut, downloadAttestation } = require('../controllers/admin.controller');

router.use(verifyToken, requireRole('admin'));

router.get('/users', listUsers);
router.patch('/users/:id/statut', setStatut);
router.get('/users/:id/attestation', downloadAttestation);

module.exports = router;
