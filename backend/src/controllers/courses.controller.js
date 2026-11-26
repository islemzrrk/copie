const fs = require('fs');
const path = require('path');
const pool = require('../config/db');
const { FILE_TYPES } = require('../middlewares/upload');
const storage = require('../lib/storage');

const RESOURCE_TYPES = ['pdf', 'video', 'lien'];

// $1 est toujours l'identifiant de l'utilisateur connecte.
const SELECT_COURSES = `
  SELECT c.id, c.titre, c.description, c.publie, c.created_at, c.enseignant_id,
         m.id AS matiere_id, m.nom AS matiere,
         n.code AS niveau_code, n.libelle AS niveau,
         u.nom AS enseignant,
         (SELECT COUNT(*)::int FROM resources r WHERE r.course_id = c.id) AS nb_ressources,
         (SELECT COUNT(*)::int FROM enrollments e WHERE e.course_id = c.id) AS nb_inscrits,
         EXISTS (SELECT 1 FROM enrollments e WHERE e.course_id = c.id AND e.user_id = $1) AS inscrit
  FROM courses c
  JOIN matieres m ON m.id = c.matiere_id
  JOIN niveaux n ON n.code = c.niveau_code
  JOIN users u ON u.id = c.enseignant_id`;

// Supprime un fichier stocke (sans erreur s'il n'existe plus).
const removeStoredFile = (name, stockage = 'local') => storage.remove(name, stockage);

const serverError = (res, err) => {
  console.error(err);
  return res.status(500).json({ message: 'Erreur serveur.' });
};

const parseId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

async function fetchCourse(id, userId) {
  const result = await pool.query(`${SELECT_COURSES} WHERE c.id = $2`, [userId, id]);
  return result.rows[0] || null;
}

async function studentLevel(userId) {
  const result = await pool.query('SELECT niveau_code FROM users WHERE id = $1', [userId]);
  return result.rows[0]?.niveau_code || null;
}

// Un enseignant ne cree des cours que dans ses matieres et ses niveaux.
async function canTeach(userId, matiereId, niveauCode) {
  const [m, n] = await Promise.all([
    pool.query('SELECT 1 FROM enseignant_matieres WHERE user_id = $1 AND matiere_id = $2', [userId, matiereId]),
    pool.query(
      `SELECT 1 FROM enseignant_niveaux en JOIN niveaux nv ON nv.code = en.niveau_code
       WHERE en.user_id = $1 AND en.niveau_code = $2 AND nv.actif`,
      [userId, niveauCode]
    ),
  ]);
  return m.rowCount > 0 && n.rowCount > 0;
}

function validateCourseBody(body) {
  const { titre, description, matiere_id, niveau_code } = body || {};
  const cleanTitre = typeof titre === 'string' ? titre.trim() : '';
  const cleanDescription = typeof description === 'string' ? description.trim() : '';
  const matiereId = parseId(matiere_id);

  if (cleanTitre.length < 3 || cleanTitre.length > 150) {
    return { error: 'Le titre doit contenir entre 3 et 150 caractères.' };
  }
  if (cleanDescription.length > 2000) {
    return { error: 'La description est limitée à 2000 caractères.' };
  }
  if (!matiereId) return { error: 'Choisissez une matière.' };
  if (typeof niveau_code !== 'string' || !niveau_code) return { error: 'Choisissez un niveau.' };

  return { titre: cleanTitre, description: cleanDescription, matiereId, niveauCode: niveau_code };
}

// Verifie que le cours existe et appartient a l'enseignant connecte.
async function ownedCourse(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ message: 'Identifiant invalide.' });
    return null;
  }
  const result = await pool.query('SELECT id, enseignant_id FROM courses WHERE id = $1', [id]);
  const course = result.rows[0];
  if (!course) {
    res.status(404).json({ message: 'Cours introuvable.' });
    return null;
  }
  if (course.enseignant_id !== req.user.id) {
    res.status(403).json({ message: 'Ce cours ne vous appartient pas.' });
    return null;
  }
  return course;
}

// ---------- Enseignant ----------

// GET /api/courses/options : matieres et niveaux que l'enseignant peut utiliser
async function options(req, res) {
  try {
    const [matieres, niveaux] = await Promise.all([
      pool.query(
        `SELECT m.id, m.nom FROM enseignant_matieres em JOIN matieres m ON m.id = em.matiere_id
         WHERE em.user_id = $1 ORDER BY m.nom`,
        [req.user.id]
      ),
      pool.query(
        `SELECT nv.code, nv.libelle FROM enseignant_niveaux en JOIN niveaux nv ON nv.code = en.niveau_code
         WHERE en.user_id = $1 AND nv.actif ORDER BY nv.ordre`,
        [req.user.id]
      ),
    ]);
    return res.json({ matieres: matieres.rows, niveaux: niveaux.rows });
  } catch (err) {
    return serverError(res, err);
  }
}

// GET /api/courses/mine
async function listMine(req, res) {
  try {
    const result = await pool.query(
      `${SELECT_COURSES} WHERE c.enseignant_id = $1 ORDER BY c.created_at DESC`,
      [req.user.id]
    );
    return res.json({ courses: result.rows });
  } catch (err) {
    return serverError(res, err);
  }
}

// POST /api/courses
async function createCourse(req, res) {
  try {
    const data = validateCourseBody(req.body);
    if (data.error) return res.status(400).json({ message: data.error });
    if (!(await canTeach(req.user.id, data.matiereId, data.niveauCode))) {
      return res.status(403).json({ message: 'Vous n’enseignez pas cette matière ou ce niveau.' });
    }

    const inserted = await pool.query(
      `INSERT INTO courses (enseignant_id, matiere_id, niveau_code, titre, description)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [req.user.id, data.matiereId, data.niveauCode, data.titre, data.description]
    );
    return res.status(201).json(await fetchCourse(inserted.rows[0].id, req.user.id));
  } catch (err) {
    return serverError(res, err);
  }
}

// PUT /api/courses/:id
async function updateCourse(req, res) {
  try {
    const course = await ownedCourse(req, res);
    if (!course) return null;

    const data = validateCourseBody(req.body);
    if (data.error) return res.status(400).json({ message: data.error });
    if (!(await canTeach(req.user.id, data.matiereId, data.niveauCode))) {
      return res.status(403).json({ message: 'Vous n’enseignez pas cette matière ou ce niveau.' });
    }

    await pool.query(
      `UPDATE courses SET titre = $1, description = $2, matiere_id = $3, niveau_code = $4, updated_at = NOW()
       WHERE id = $5`,
      [data.titre, data.description, data.matiereId, data.niveauCode, course.id]
    );
    return res.json(await fetchCourse(course.id, req.user.id));
  } catch (err) {
    return serverError(res, err);
  }
}

// PATCH /api/courses/:id/publication  { publie: true | false }
async function setPublication(req, res) {
  try {
    const course = await ownedCourse(req, res);
    if (!course) return null;
    if (typeof req.body?.publie !== 'boolean') {
      return res.status(400).json({ message: 'Le champ « publie » doit être vrai ou faux.' });
    }
    await pool.query('UPDATE courses SET publie = $1, updated_at = NOW() WHERE id = $2', [req.body.publie, course.id]);
    return res.json(await fetchCourse(course.id, req.user.id));
  } catch (err) {
    return serverError(res, err);
  }
}

// DELETE /api/courses/:id
async function deleteCourse(req, res) {
  try {
    const course = await ownedCourse(req, res);
    if (!course) return null;
    const files = await pool.query(
      'SELECT fichier_chemin, stockage FROM resources WHERE course_id = $1 AND fichier_chemin IS NOT NULL',
      [course.id]
    );
    await pool.query('DELETE FROM courses WHERE id = $1', [course.id]);
    files.rows.forEach((f) => removeStoredFile(f.fichier_chemin, f.stockage));
    return res.status(204).end();
  } catch (err) {
    return serverError(res, err);
  }
}

// POST /api/courses/:id/resources  { titre, type, url }
async function addResource(req, res) {
  try {
    const course = await ownedCourse(req, res);
    if (!course) return null;

    const { titre, type, url } = req.body || {};
    const cleanTitre = typeof titre === 'string' ? titre.trim() : '';
    if (cleanTitre.length < 2 || cleanTitre.length > 150) {
      return res.status(400).json({ message: 'Le titre de la ressource doit contenir entre 2 et 150 caractères.' });
    }
    if (!RESOURCE_TYPES.includes(type)) {
      return res.status(400).json({ message: 'Type de ressource invalide (pdf, video ou lien).' });
    }
    let cleanUrl = '';
    try {
      const parsed = new URL(typeof url === 'string' ? url.trim() : '');
      if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('protocole');
      cleanUrl = parsed.toString();
    } catch {
      return res.status(400).json({ message: 'Adresse invalide : elle doit commencer par http:// ou https://.' });
    }
    if (cleanUrl.length > 2000) {
      return res.status(400).json({ message: 'Adresse trop longue.' });
    }

    const result = await pool.query(
      `INSERT INTO resources (course_id, titre, type, url, position)
       VALUES ($1, $2, $3, $4, (SELECT COALESCE(MAX(position), 0) + 1 FROM resources WHERE course_id = $1))
       RETURNING id, titre, type, url`,
      [course.id, cleanTitre, type, cleanUrl]
    );
    return res.status(201).json(result.rows[0]);
  } catch (err) {
    return serverError(res, err);
  }
}

// DELETE /api/courses/:id/resources/:resourceId
async function deleteResource(req, res) {
  try {
    const course = await ownedCourse(req, res);
    if (!course) return null;
    const resourceId = parseId(req.params.resourceId);
    if (!resourceId) return res.status(400).json({ message: 'Identifiant invalide.' });

    const result = await pool.query(
      'DELETE FROM resources WHERE id = $1 AND course_id = $2 RETURNING fichier_chemin, stockage',
      [resourceId, course.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ message: 'Ressource introuvable.' });
    removeStoredFile(result.rows[0].fichier_chemin, result.rows[0].stockage);
    return res.status(204).end();
  } catch (err) {
    return serverError(res, err);
  }
}

// ---------- Eleve (et administrateur en lecture) ----------

// GET /api/courses?matiere=<id>&q=<texte> : catalogue des cours publies
// Un eleve ne voit que les cours de son annee ; un compte sans niveau voit tout.
async function listCatalogue(req, res) {
  try {
    const params = [req.user.id];
    const where = ['c.publie = TRUE'];

    if (req.user.role === 'etudiant') {
      const niveau = await studentLevel(req.user.id);
      if (niveau) {
        params.push(niveau);
        where.push(`c.niveau_code = $${params.length}`);
      }
    }

    const matiere = parseId(req.query.matiere);
    if (matiere) {
      params.push(matiere);
      where.push(`c.matiere_id = $${params.length}`);
    }

    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
    if (q) {
      params.push(`%${q.replace(/[\\%_]/g, '\\$&')}%`);
      where.push(`(c.titre ILIKE $${params.length} OR c.description ILIKE $${params.length})`);
    }

    const result = await pool.query(
      `${SELECT_COURSES} WHERE ${where.join(' AND ')} ORDER BY c.created_at DESC`,
      params
    );
    return res.json({ courses: result.rows });
  } catch (err) {
    return serverError(res, err);
  }
}

// GET /api/courses/enrolled
async function listEnrolled(req, res) {
  try {
    const result = await pool.query(
      `${SELECT_COURSES}
       JOIN enrollments mine ON mine.course_id = c.id AND mine.user_id = $1
       WHERE c.publie = TRUE
       ORDER BY mine.created_at DESC`,
      [req.user.id]
    );
    return res.json({ courses: result.rows });
  } catch (err) {
    return serverError(res, err);
  }
}

// GET /api/courses/:id
// Les ressources ne sont visibles que par le proprietaire, l'administrateur et les eleves inscrits.
async function getCourse(req, res) {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Identifiant invalide.' });

    const course = await fetchCourse(id, req.user.id);
    const notFound = () => res.status(404).json({ message: 'Cours introuvable.' });
    if (!course) return notFound();

    const owner = course.enseignant_id === req.user.id;
    const admin = req.user.role === 'admin';

    if (!owner && !admin) {
      if (req.user.role !== 'etudiant' || !course.publie) return notFound();
      const niveau = await studentLevel(req.user.id);
      if (niveau && niveau !== course.niveau_code && !course.inscrit) return notFound();
    }

    const canSeeResources = owner || admin || course.inscrit;
    let ressources = [];
    if (canSeeResources) {
      const result = await pool.query(
        `SELECT id, titre, type, url, fichier_nom, fichier_taille,
                (fichier_chemin IS NOT NULL) AS est_fichier
         FROM resources WHERE course_id = $1 ORDER BY position, id`,
        [id]
      );
      ressources = result.rows;
    }

    const { enseignant_id, ...visible } = course;
    return res.json({ ...visible, proprietaire: owner, acces_ressources: canSeeResources, ressources });
  } catch (err) {
    return serverError(res, err);
  }
}

// POST /api/courses/:id/enroll
async function enroll(req, res) {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Identifiant invalide.' });

    const course = await fetchCourse(id, req.user.id);
    if (!course || !course.publie) return res.status(404).json({ message: 'Cours introuvable.' });

    const niveau = await studentLevel(req.user.id);
    if (niveau && niveau !== course.niveau_code) {
      return res.status(403).json({ message: 'Ce cours est réservé à un autre niveau.' });
    }

    await pool.query(
      'INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [req.user.id, id]
    );
    return res.json({ inscrit: true });
  } catch (err) {
    return serverError(res, err);
  }
}

// DELETE /api/courses/:id/enroll
async function unenroll(req, res) {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Identifiant invalide.' });
    await pool.query('DELETE FROM enrollments WHERE user_id = $1 AND course_id = $2', [req.user.id, id]);
    return res.json({ inscrit: false });
  } catch (err) {
    return serverError(res, err);
  }
}

// Middleware : le cours existe et appartient a l'enseignant (verifie avant de recevoir un fichier).
async function ownerOnly(req, res, next) {
  try {
    const course = await ownedCourse(req, res);
    if (!course) return null;
    req.course = course;
    return next();
  } catch (err) {
    return serverError(res, err);
  }
}

// Les noms de fichiers arrivent parfois decodes en latin1 : on corrige si necessaire.
function fixFileName(name) {
  const decoded = Buffer.from(name, 'latin1').toString('utf8');
  return (decoded.includes('\uFFFD') ? name : decoded).slice(0, 255);
}

// POST /api/courses/:id/resources/file  (multipart : champ « fichier », champ facultatif « titre »)
async function addFileResource(req, res) {
  const file = req.file;
  let stockage = 'local';
  try {
    if (!file) return res.status(400).json({ message: 'Choisissez un fichier.' });

    const info = FILE_TYPES[path.extname(file.filename).toLowerCase()];
    const originalName = fixFileName(file.originalname);
    const defaultTitle = originalName.replace(/\.[^.]+$/, '');
    const titre = (typeof req.body?.titre === 'string' && req.body.titre.trim()) || defaultTitle;

    if (titre.length < 2 || titre.length > 150) {
      removeStoredFile(file.filename);
      return res.status(400).json({ message: 'Le titre de la ressource doit contenir entre 2 et 150 caractères.' });
    }

    stockage = await storage.save(file, info.mime);
    const result = await pool.query(
      `INSERT INTO resources (course_id, titre, type, fichier_nom, fichier_chemin, fichier_taille, stockage, position)
       VALUES ($1, $2, $3, $4, $5, $6, $7, (SELECT COALESCE(MAX(position), 0) + 1 FROM resources WHERE course_id = $1))
       RETURNING id, titre, type, fichier_nom, fichier_taille, TRUE AS est_fichier`,
      [req.course.id, titre, info.type, originalName, file.filename, file.size, stockage]
    );
    return res.status(201).json(result.rows[0]);
  } catch (err) {
    if (file) removeStoredFile(file.filename, stockage);
    return serverError(res, err);
  }
}

// GET /api/courses/:id/resources/:resourceId/file[?inline=1]
// Reserve au proprietaire, a l'administrateur et aux eleves inscrits.
async function getResourceFile(req, res) {
  try {
    const id = parseId(req.params.id);
    const resourceId = parseId(req.params.resourceId);
    if (!id || !resourceId) return res.status(400).json({ message: 'Identifiant invalide.' });

    const course = await fetchCourse(id, req.user.id);
    if (!course) return res.status(404).json({ message: 'Fichier introuvable.' });

    const owner = course.enseignant_id === req.user.id;
    const allowed =
      owner || req.user.role === 'admin' || (req.user.role === 'etudiant' && course.publie && course.inscrit);
    if (!allowed) {
      return res.status(403).json({ message: 'Accès réservé aux élèves inscrits à ce cours.' });
    }

    const result = await pool.query(
      `SELECT fichier_nom, fichier_chemin, stockage FROM resources
       WHERE id = $1 AND course_id = $2 AND fichier_chemin IS NOT NULL`,
      [resourceId, id]
    );
    const row = result.rows[0];
    if (!row) return res.status(404).json({ message: 'Fichier introuvable.' });

    const info = FILE_TYPES[path.extname(row.fichier_chemin).toLowerCase()];
    if (!info) return res.status(404).json({ message: 'Fichier introuvable.' });

    return storage.send(res, {
      key: row.fichier_chemin,
      stockage: row.stockage,
      nom: row.fichier_nom,
      mime: info.mime,
      inline: req.query.inline === '1' && Boolean(info.inline),
    });
  } catch (err) {
    return serverError(res, err);
  }
}

module.exports = {
  options, listMine, createCourse, updateCourse, setPublication, deleteCourse,
  addResource, deleteResource, listCatalogue, listEnrolled, getCourse, enroll, unenroll,
  ownerOnly, addFileResource, getResourceFile,
};
