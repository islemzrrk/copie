// Outils pour les fichiers reçus de l'API (téléchargés avec le jeton de connexion).

export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// Ouvre un fichier dans un nouvel onglet. À appeler dans le gestionnaire de clic :
// la fenêtre est ouverte tout de suite pour ne pas être bloquée, puis remplie à l'arrivée du fichier.
export async function openInTab(fetchBlob, fallbackName) {
  const win = window.open('', '_blank');
  try {
    const blob = await fetchBlob();
    if (win) win.location.href = URL.createObjectURL(blob);
    else saveBlob(blob, fallbackName);
  } catch (err) {
    if (win) win.close();
    throw err;
  }
}
