const pool = require('../config/db');
const path = require('path');
const { getProfile } = require('../lib/userQueries');
const storage = require('../lib/storage');
const { ATTESTATION_TYPES } = require('../middlewares/upload');
const { fixFileName, sendAttestation } = require('../lib/attestation');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// GET /api/users/me
async function getMe(req, res) {
  try {
    const profile = await getProfile(req.user.id);
    if (!profile) {
      return res.status(404).json({ message: 'Utilisateur introuvable.' });
    }
    return res.json(profile);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur.' });
  }
}

// PUT /api/users/me  (nom et e-mail modifiables ; le role ne l'est pas)
async function updateMe(req, res) {
  try {
    const { nom, email } = req.body || {};

    if (!nom || !email) {
      return res.status(400).json({ message: 'Nom et e-mail obligatoires.' });
    }
    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ message: 'Adresse e-mail invalide.' });
    }

    const result = await pool.query(
      'UPDATE users SET nom = $1, email = $2 WHERE id = $3 RETURNING id',
      [nom.trim(), email.trim().toLowerCase(), req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Utilisateur introuvable.' });
    }
    return res.json(await getProfile(req.user.id));
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ message: 'Cette adresse e-mail est déjà utilisée.' });
    }
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur.' });
  }
}

const uniq = (list) => [...new Set(list)];

// PUT /api/users/me/enseignement  { matiere_id: id, niveaux: [codes] }  (enseignant : une matiere, plusieurs niveaux)
// Remplace les matieres et niveaux enseignes. Refuse de retirer ceux qu'un cours utilise encore.
async function updateEnseignement(req, res) {
  try {
    const niveaux = uniq((Array.isArray(req.body?.niveaux) ? req.body.niveaux : []).filter((x) => typeof x === 'string'));
    const matiereId = Number(req.body?.matiere_id);
    const matieres = Number.isInteger(matiereId) && matiereId > 0 ? [matiereId] : [];

    if (matieres.length === 0) return res.status(400).json({ message: 'Choisissez votre matière (une seule par enseignant).' });
    if (niveaux.length === 0) return res.status(400).json({ message: 'Choisissez au moins un niveau.' });

    const [knownNiveaux, knownMatieres] = await Promise.all([
      pool.query('SELECT code FROM niveaux WHERE actif AND code = ANY($1::varchar[])', [niveaux]),
      pool.query('SELECT id FROM matieres WHERE id = ANY($1::int[])', [matieres]),
    ]);
    if (knownNiveaux.rowCount !== niveaux.length) return res.status(400).json({ message: 'Niveau invalide.' });
    if (knownMatieres.rowCount !== matieres.length) return res.status(400).json({ message: 'Matière invalide.' });

    const used = await pool.query(
      `SELECT titre FROM courses
       WHERE enseignant_id = $1
         AND (NOT (matiere_id = ANY($2::int[])) OR NOT (niveau_code = ANY($3::varchar[])))
       ORDER BY titre LIMIT 3`,
      [req.user.id, matieres, niveaux]
    );
    if (used.rowCount > 0) {
      const titres = used.rows.map((r) => `« ${r.titre} »`).join(', ');
      return res.status(409).json({
        message: `Impossible de retirer une matière ou un niveau encore utilisé par vos cours : ${titres}. Modifiez ou supprimez ces cours d’abord.`,
      });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM enseignant_matieres WHERE user_id = $1', [req.user.id]);
      await client.query('DELETE FROM enseignant_niveaux WHERE user_id = $1', [req.user.id]);
      await client.query(
        'INSERT INTO enseignant_matieres (user_id, matiere_id) SELECT $1::int, UNNEST($2::int[])',
        [req.user.id, matieres]
      );
      await client.query(
        'INSERT INTO enseignant_niveaux (user_id, niveau_code) SELECT $1::int, UNNEST($2::varchar[])',
        [req.user.id, niveaux]
      );
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    return res.json(await getProfile(req.user.id));
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur.' });
  }
}

// POST /api/users/me/attestation  (multipart : champ « attestation ») : depose ou remplace l'attestation de CAPES
async function uploadAttestation(req, res) {
  const file = req.file;
  let stockage = 'local';
  try {
    if (!file) return res.status(400).json({ message: 'Choisissez un fichier (PDF, JPG ou PNG).' });
    const info = ATTESTATION_TYPES[path.extname(file.filename).toLowerCase()];
    const previous = (await pool.query(
      'SELECT attestation_cle, attestation_stockage FROM users WHERE id = $1',
      [req.user.id]
    )).rows[0];

    stockage = await storage.save(file, info.mime);
    await pool.query(
      `UPDATE users SET attestation_cle = $1, attestation_nom = $2, attestation_stockage = $3, attestation_le = NOW()
       WHERE id = $4`,
      [file.filename, fixFileName(file.originalname), stockage, req.user.id]
    );
    if (previous?.attestation_cle) await storage.remove(previous.attestation_cle, previous.attestation_stockage);
    return res.json(await getProfile(req.user.id));
  } catch (err) {
    if (file) await storage.remove(file.filename, stockage);
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur.' });
  }
}

// GET /api/users/me/attestation[?inline=1]
async function downloadAttestation(req, res) {
  try {
    const row = (await pool.query(
      'SELECT attestation_cle, attestation_nom, attestation_stockage FROM users WHERE id = $1',
      [req.user.id]
    )).rows[0];
    if (!row?.attestation_cle) return res.status(404).json({ message: 'Aucune attestation déposée.' });
    return sendAttestation(res, row, req.query.inline === '1');
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur.' });
  }
}

module.exports = { getMe, updateMe, updateEnseignement, uploadAttestation, downloadAttestation };
