const router = require('express').Router();
const { verifyToken, requireRole } = require('../middlewares/auth');
const { uploadFile } = require('../middlewares/upload');
const c = require('../controllers/courses.controller');

router.use(verifyToken);

// Routes fixes d'abord, puis celles avec :id
router.get('/options', requireRole('enseignant'), c.options);
router.get('/mine', requireRole('enseignant'), c.listMine);
router.get('/enrolled', requireRole('etudiant'), c.listEnrolled);
router.get('/', requireRole('etudiant', 'admin'), c.listCatalogue);
router.post('/', requireRole('enseignant'), c.createCourse);

router.get('/:id', c.getCourse);
router.put('/:id', requireRole('enseignant'), c.updateCourse);
router.patch('/:id/publication', requireRole('enseignant'), c.setPublication);
router.delete('/:id', requireRole('enseignant'), c.deleteCourse);

router.post('/:id/resources', requireRole('enseignant'), c.addResource);
// Fichier de l'appareil : on verifie le proprietaire AVANT de recevoir le fichier
router.post('/:id/resources/file', requireRole('enseignant'), c.ownerOnly, uploadFile, c.addFileResource);
router.get('/:id/resources/:resourceId/file', c.getResourceFile);
router.delete('/:id/resources/:resourceId', requireRole('enseignant'), c.deleteResource);

router.post('/:id/enroll', requireRole('etudiant'), c.enroll);
router.delete('/:id/enroll', requireRole('etudiant'), c.unenroll);

module.exports = router;
