import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { plural } from '../components/CourseCard';

export default function MyCourses() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [confirming, setConfirming] = useState(null);

  const load = useCallback(async () => {
    try {
      setCourses((await api.myCourses()).courses);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const run = async (id, action) => {
    setBusyId(id);
    setError('');
    try {
      await action();
      setConfirming(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <main className="mx-auto max-w-4xl px-5 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Mes cours</h1>
          <p className="mt-2 text-ink-soft">Créez vos cours, ajoutez des ressources, puis publiez-les pour vos élèves.</p>
        </div>
        <Link to="/my-courses/new" className="btn btn-primary">Nouveau cours</Link>
      </div>

      {error && <p role="alert" className="mt-6 border-l-4 border-pen bg-sheet px-3 py-2 font-semibold text-pen">{error}</p>}
      {loading && <p className="mt-6 text-ink-soft">Chargement…</p>}

      <ul className="mt-6 grid gap-4" aria-live="polite">
        {!loading && !error && courses.length === 0 && (
          <li className="rounded border-2 border-dashed border-line bg-sheet px-4 py-10 text-center text-ink-soft">
            Vous n’avez pas encore de cours. Cliquez sur « Nouveau cours » pour commencer.
          </li>
        )}

        {courses.map((c) => (
          <li key={c.id} className="rounded border-2 border-line bg-sheet p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="grid gap-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="marker px-1 text-sm font-bold">{c.matiere}</span>
                  <span className="text-sm text-ink-soft">{c.niveau}</span>
                  <span className={`text-sm font-bold ${c.publie ? 'text-ok' : 'text-pen'}`}>{c.publie ? 'Publié' : 'Brouillon'}</span>
                </div>
                <h2 className="text-lg font-bold leading-snug">{c.titre}</h2>
                <p className="text-sm text-ink-soft">{plural(c.nb_ressources, 'ressource')} · {plural(c.nb_inscrits, 'inscrit')}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Link to={`/courses/${c.id}`} className="btn btn-ghost btn-sm">Voir</Link>
                <Link to={`/my-courses/${c.id}/edit`} className="btn btn-ghost btn-sm">Modifier</Link>
                <button type="button" className="btn btn-primary btn-sm" disabled={busyId === c.id} onClick={() => run(c.id, () => api.setPublication(c.id, !c.publie))}>
                  {c.publie ? 'Dépublier' : 'Publier'}
                </button>
                <button type="button" className="btn btn-ghost btn-sm" disabled={busyId === c.id} onClick={() => setConfirming(c.id)}>Supprimer</button>
              </div>
            </div>

            {confirming === c.id && (
              <div className="mt-4 flex flex-wrap items-center gap-3 border-t-2 border-line pt-4">
                <p className="font-semibold text-pen">Supprimer ce cours, ses ressources et ses inscriptions ?</p>
                <button type="button" className="btn btn-primary btn-sm" disabled={busyId === c.id} onClick={() => run(c.id, () => api.deleteCourse(c.id))}>Oui, supprimer</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(null)}>Annuler</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
