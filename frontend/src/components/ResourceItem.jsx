import { useState } from 'react';
import { api } from '../lib/api';

export const TYPE_LABELS = { pdf: 'PDF', video: 'Vidéo', lien: 'Lien', document: 'Document', audio: 'Audio' };
const OPENABLE = /\.(pdf|mp4|webm|mp3|png|jpe?g|gif|webp|txt)$/i;

export const formatSize = (bytes) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} Ko`
    : `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`;

// Une ressource : lien externe ou fichier téléversé (téléchargé avec le jeton de connexion).
export default function ResourceItem({ courseId, resource: r, onRemove }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = (blob) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = r.fichier_nom;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };

  const download = async () => {
    setBusy(true);
    setError('');
    try {
      save(await api.downloadResource(courseId, r.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const open = async () => {
    setError('');
    const win = window.open('', '_blank'); // ouvert tout de suite pour ne pas être bloqué
    setBusy(true);
    try {
      const blob = await api.downloadResource(courseId, r.id, true);
      if (win) win.location.href = URL.createObjectURL(blob);
      else save(blob);
    } catch (err) {
      if (win) win.close();
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="rounded border-2 border-line bg-sheet px-3 py-2">
      <div className="flex flex-wrap items-center gap-3">
        <span className="w-20 shrink-0 text-sm font-bold text-pen">{TYPE_LABELS[r.type] || r.type}</span>

        {r.est_fichier ? (
          <span className="min-w-0 flex-1">
            <span className="font-semibold">{r.titre}</span>
            <span className="block truncate text-sm text-ink-soft">{r.fichier_nom} · {formatSize(r.fichier_taille)}</span>
          </span>
        ) : (
          <a href={r.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate font-semibold underline decoration-2 underline-offset-4 hover:bg-mark">
            {r.titre}
          </a>
        )}

        <div className="flex flex-wrap gap-2">
          {r.est_fichier && OPENABLE.test(r.fichier_nom) && (
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={open}>Ouvrir</button>
          )}
          {r.est_fichier && (
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={download}>Télécharger</button>
          )}
          {onRemove && <button type="button" className="btn btn-ghost btn-sm" onClick={() => onRemove(r.id)}>Retirer</button>}
        </div>
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-pen">{error}</p>}
    </li>
  );
}
