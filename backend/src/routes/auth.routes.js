const router = require('express').Router();
const { optionalAttestation } = require('../middlewares/upload');
const { register, login } = require('../controllers/auth.controller');

// JSON pour un eleve, multipart (avec l'attestation de CAPES) pour un enseignant
router.post('/register', optionalAttestation, register);
router.post('/login', login);

module.exports = router;
