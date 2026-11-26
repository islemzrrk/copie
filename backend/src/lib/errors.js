// Reponse 500 commune : message precis si la base de donnees n'est pas a jour.
function serverError(res, err) {
  console.error(err);
  if (err && (err.code === '42P01' || err.code === '42703')) {
    return res.status(500).json({
      message: 'La base de données n’est pas à jour. Exécutez backend/db/06_fichiers.sql puis 07_quiz.sql dans pgAdmin, puis relancez le serveur.',
    });
  }
  if (err && err.code === '23514') {
    return res.status(500).json({
      message: 'La base de données refuse ce type de ressource. Exécutez de nouveau backend/db/06_fichiers.sql dans pgAdmin.',
    });
  }
  return res.status(500).json({ message: 'Erreur serveur.' });
}

module.exports = { serverError };
