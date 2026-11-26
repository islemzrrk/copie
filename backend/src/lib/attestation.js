const path = require('path');
const storage = require('./storage');
const { ATTESTATION_TYPES } = require('../middlewares/upload');

// Les noms de fichiers arrivent parfois decodes en latin1 : on corrige si necessaire.
function fixFileName(name) {
  const decoded = Buffer.from(name, 'latin1').toString('utf8');
  return (decoded.includes('\uFFFD') ? name : decoded).slice(0, 255);
}

// row : { attestation_cle, attestation_nom, attestation_stockage }
function sendAttestation(res, row, inline = false) {
  const info = ATTESTATION_TYPES[path.extname(row.attestation_cle || '').toLowerCase()];
  if (!info) return res.status(404).json({ message: 'Attestation introuvable.' });
  return storage.send(res, {
    key: row.attestation_cle,
    stockage: row.attestation_stockage || 'local',
    nom: row.attestation_nom || 'attestation',
    mime: info.mime,
    inline: inline && Boolean(info.inline),
  });
}

module.exports = { fixFileName, sendAttestation };
