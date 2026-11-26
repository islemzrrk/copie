const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const path = require('path');
const { validatePassword } = require('../lib/password');
const storage = require('../lib/storage');
const { ATTESTATION_TYPES } = require('../middlewares/upload');
const { fixFileName } = require('../lib/attestation');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Un compte administrateur ne peut pas etre cree depuis l'inscription publique.
const SELF_REGISTER_ROLES = ['etudiant', 'enseignant'];
const uniq = (list) => [...new Set(list)];

// En multipart, les listes arrivent sous forme de texte JSON : '["lycee_1","lycee_bac"]'
function asList(value) {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string') return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function signToken(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET manquant dans le fichier .env');
  }
  return jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '2h',
  });
}

function publicUser(row) {
  return { id: row.id, nom: row.nom, email: row.email, role: row.role, statut: row.statut };
}

// POST /api/auth/register
// Etudiant : { niveau: 'lycee_1' | 'lycee_2' | 'lycee_3' | 'lycee_bac' | 'fac' }
// Enseignant : { matiere_id: id (une seule matiere), niveaux: [codes] (au moins un) }
// Le compte est cree « en_attente » : un administrateur doit le valider.
async function register(req, res) {
  try {
    const { nom, email, mot_de_passe, role, niveau } = req.body || {};

    if (!nom || !email || !mot_de_passe || !role) {
      return res.status(400).json({ message: 'Tous les champs sont obligatoires.' });
    }
    if ([nom, email, mot_de_passe, role].some((v) => typeof v !== 'string')) {
      return res.status(400).json({ message: 'Données invalides.' });
    }
    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ message: 'Adresse e-mail invalide.' });
    }
    const passwordError = validatePassword(mot_de_passe, nom);
    if (passwordError) {
      return res.status(400).json({ message: passwordError });
    }
    if (!SELF_REGISTER_ROLES.includes(role)) {
      return res.status(400).json({ message: 'Rôle invalide (etudiant ou enseignant).' });
    }

    let niveauCode = null;
    let niveauxList = [];
    let matieresList = [];

    if (role === 'etudiant') {
      if (!niveau || typeof niveau !== 'string') {
        return res.status(400).json({ message: 'Choisissez votre année au lycée.' });
      }
      niveauCode = niveau;
    } else {
      const rawNiveaux = asList(req.body.niveaux);
      const matiereId = Number(req.body.matiere_id);
      niveauxList = uniq(rawNiveaux.filter((x) => typeof x === 'string'));
      if (!Number.isInteger(matiereId) || matiereId <= 0) {
        return res.status(400).json({ message: 'Choisissez votre matière (une seule par enseignant).' });
      }
      matieresList = [matiereId];
      if (niveauxList.length === 0) {
        return res.status(400).json({ message: 'Choisissez au moins un niveau.' });
      }
      if (!req.file) {
        return res.status(400).json({ message: 'Déposez votre attestation de CAPES (PDF, JPG ou PNG, 10 Mo maximum).' });
      }
    }

    // Les niveaux et matieres doivent exister en base.
    const codes = role === 'etudiant' ? [niveauCode] : niveauxList;
    const knownCodes = await pool.query('SELECT code FROM niveaux WHERE actif AND code = ANY($1::varchar[])', [codes]);
    if (knownCodes.rowCount !== codes.length) {
      return res.status(400).json({ message: 'Niveau invalide.' });
    }
    if (role === 'enseignant') {
      const knownMatieres = await pool.query('SELECT id FROM matieres WHERE id = ANY($1::int[])', [matieresList]);
      if (knownMatieres.rowCount !== matieresList.length) {
        return res.status(400).json({ message: 'Matière invalide.' });
      }
    }

    // Attestation de CAPES : envoyee dans le stockage (disque ou cloud) avant la creation du compte
    let attestation = null;
    if (role === 'enseignant') {
      const info = ATTESTATION_TYPES[path.extname(req.file.filename).toLowerCase()];
      attestation = {
        cle: req.file.filename,
        nom: fixFileName(req.file.originalname),
        stockage: await storage.save(req.file, info.mime),
      };
    }

    const hash = await bcrypt.hash(mot_de_passe, 10);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const inserted = await client.query(
        `INSERT INTO users (nom, email, mot_de_passe, role, niveau_code,
                            attestation_cle, attestation_nom, attestation_stockage, attestation_le)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id, nom, email, role, statut`,
        [
          nom.trim(), email.trim().toLowerCase(), hash, role, niveauCode,
          attestation?.cle ?? null, attestation?.nom ?? null, attestation?.stockage ?? null, attestation ? new Date() : null,
        ]
      );
      const user = inserted.rows[0];

      if (role === 'enseignant') {
        await client.query(
          'INSERT INTO enseignant_niveaux (user_id, niveau_code) SELECT $1::int, UNNEST($2::varchar[])',
          [user.id, niveauxList]
        );
        await client.query(
          'INSERT INTO enseignant_matieres (user_id, matiere_id) SELECT $1::int, UNNEST($2::int[])',
          [user.id, matieresList]
        );
      }

      await client.query('COMMIT');
      return res.status(201).json({
        message: 'Inscription reçue. Votre compte sera activé après validation par un administrateur.',
        user: publicUser(user),
      });
    } catch (err) {
      await client.query('ROLLBACK');
      if (attestation) await storage.remove(attestation.cle, attestation.stockage);
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ message: 'Cette adresse e-mail est déjà utilisée.' });
    }
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur.' });
  }
}

// POST /api/auth/login
async function login(req, res) {
  try {
    const { email, mot_de_passe } = req.body || {};

    if (!email || !mot_de_passe) {
      return res.status(400).json({ message: 'E-mail et mot de passe obligatoires.' });
    }

    const result = await pool.query('SELECT * FROM users WHERE email = $1', [
      email.trim().toLowerCase(),
    ]);
    const user = result.rows[0];

    // Meme message dans les deux cas pour ne pas reveler si l'e-mail existe.
    const ok = user && (await bcrypt.compare(mot_de_passe, user.mot_de_passe));
    if (!ok) {
      return res.status(401).json({ message: 'E-mail ou mot de passe incorrect.' });
    }

    if (user.statut === 'en_attente') {
      return res.status(403).json({
        statut: user.statut,
        message: 'Votre compte est en attente de validation par un administrateur.',
      });
    }
    if (user.statut === 'refuse') {
      const motif = user.motif_refus ? ` Motif : ${user.motif_refus}` : '';
      return res.status(403).json({
        statut: user.statut,
        message: `Votre inscription a été refusée.${motif}`,
      });
    }

    return res.json({ user: publicUser(user), token: signToken(user) });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur.' });
  }
}

module.exports = { register, login };
