const fs = require('fs');
const path = require('path');
const pool = require('../config/db');

// Applique les scripts du sprint 3 (06 et 07) au demarrage du serveur.
// Ils sont idempotents : les relancer ne change rien si la base est deja a jour.
// Ainsi, un script SQL oublie ou execute a moitie dans pgAdmin ne casse plus les cours.
const FILES = ['06_fichiers.sql', '07_quiz.sql'];
const DB_DIR = path.join(__dirname, '..', '..', 'db');

let ready = null;

function ensureSchema() {
  if (!ready) {
    ready = (async () => {
      for (const file of FILES) {
        const sql = fs.readFileSync(path.join(DB_DIR, file), 'utf8');
        await pool.query(sql);
      }
      console.log('Base de donnees a jour (fichiers et quiz).');
    })().catch((err) => {
      ready = null; // reessai a la prochaine requete
      console.error('Mise a jour de la base impossible :', err.message);
      throw err;
    });
  }
  return ready;
}

// Middleware : attend la mise a jour de la base avant de traiter une requete /api.
function schemaMiddleware(req, res, next) {
  ensureSchema().then(() => next(), () => next());
}

module.exports = { ensureSchema, schemaMiddleware };
