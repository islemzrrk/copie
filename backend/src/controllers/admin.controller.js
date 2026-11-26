const pool = require('../config/db');
const { getProfile, listByStatut, countByStatut } = require('../lib/userQueries');
const { sendAttestation } = require('../lib/attestation');

const STATUTS = ['en_attente', 'valide', 'refuse'];

// GET /api/admin/users?statut=en_attente|valide|refuse
async function listUsers(req, res) {
  try {
    const statut = req.query.statut || 'en_attente';
    if (!STATUTS.includes(statut)) {
      return res.status(400).json({ message: 'Statut invalide.' });
    }
    const [users, counts] = await Promise.all([listByStatut(statut), countByStatut()]);
    return res.json({ users, counts });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur.' });
  }
}

// PATCH /api/admin/users/:id/statut  { statut: 'valide' | 'refuse', motif?: string }
async function setStatut(req, res) {
  try {
    const id = Number(req.params.id);
    const { statut, motif } = req.body || {};

    if (!Number.isInteger(id)) {
      return res.status(400).json({ message: 'Identifiant invalide.' });
    }
    if (!['valide', 'refuse'].includes(statut)) {
      return res.status(400).json({ message: 'Statut invalide (valide ou refuse).' });
    }

    if (statut === 'valide') {
      const target = (await pool.query('SELECT role, attestation_cle FROM users WHERE id = $1', [id])).rows[0];
      if (target && target.role === 'enseignant' && !target.attestation_cle) {
        return res.status(400).json({ message: 'Impossible de valider : cet enseignant n’a pas déposé d’attestation de CAPES.' });
      }
    }

    const cleanMotif =
      statut === 'refuse' && typeof motif === 'string' && motif.trim() ? motif.trim().slice(0, 300) : null;

    const result = await pool.query(
      `UPDATE users SET statut = $1, motif_refus = $2, statut_modifie_le = NOW()
       WHERE id = $3 AND role <> 'admin'
       RETURNING id`,
      [statut, cleanMotif, id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Utilisateur introuvable (ou compte administrateur).' });
    }
    return res.json(await getProfile(id));
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur.' });
  }
}

// GET /api/admin/users/:id/attestation[?inline=1] : attestation de CAPES d'un enseignant
async function downloadAttestation(req, res) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ message: 'Identifiant invalide.' });
    const row = (await pool.query(
      `SELECT attestation_cle, attestation_nom, attestation_stockage FROM users WHERE id = $1 AND role = 'enseignant'`,
      [id]
    )).rows[0];
    if (!row?.attestation_cle) return res.status(404).json({ message: 'Aucune attestation déposée.' });
    return sendAttestation(res, row, req.query.inline === '1');
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur.' });
  }
}

module.exports = { listUsers, setStatut, downloadAttestation };
