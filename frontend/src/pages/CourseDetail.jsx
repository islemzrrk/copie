import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Check } from '../components/Marks';
import { plural } from '../components/CourseCard';
import ResourceItem from '../components/ResourceItem';
import StudentQuizzes from '../components/StudentQuizzes';

export default function CourseDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [course, setCourse] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setCourse(await api.course(id));
      setError('');
    } catch (err) {
      setCourse(null);
      setError(err.message);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const toggleEnrollment = async () => {
    setBusy(true);
    try {
      if (course.inscrit) await api.unenroll(id);
      else await api.enroll(id);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const back = user.role === 'enseignant' ? '/my-courses' : '/courses';

  if (error && !course) {
    return (
      <main className="mx-auto max-w-3xl px-5 py-12">
        <p role="alert" className="border-l-4 border-pen bg-sheet px-3 py-2 font-semibold text-pen">{error}</p>
        <Link to={back} className="btn btn-ghost mt-6">Retour aux cours</Link>
      </main>
    );
  }
  if (!course) return <p className="px-5 py-12 text-center">Chargement…</p>;

  return (
    <main className="mx-auto max-w-3xl px-5 py-12">
      <Link to={back} className="font-semibold underline decoration-pen decoration-2 underline-offset-4">Retour aux cours</Link>

      <article className="sheet mt-5 py-8 pl-12 pr-5 sm:pl-[76px] sm:pr-8">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="marker px-1 text-sm font-bold">{course.matiere}</span>
          <span className="text-sm text-ink-soft">{course.niveau}</span>
          {!course.publie && <span className="text-sm font-bold text-pen">Brouillon</span>}
        </div>
        <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight">{course.titre}</h1>
        <p className="mt-2 text-sm text-ink-soft">
          Par {course.enseignant} · {plural(course.nb_inscrits, 'inscrit')}
        </p>
        <p className="mt-5 whitespace-pre-line">{course.description || 'Pas de description.'}</p>

        {error && <p role="alert" className="mt-5 border-l-4 border-pen bg-sheet px-3 py-2 font-semibold text-pen">{error}</p>}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {user.role === 'etudiant' && (
            <button type="button" className={`btn ${course.inscrit ? 'btn-ghost' : 'btn-primary'}`} disabled={busy} onClick={toggleEnrollment}>
              {course.inscrit ? 'Se désinscrire' : 'S’inscrire à ce cours'}
            </button>
          )}
          {user.role === 'etudiant' && course.inscrit && (
            <span className="flex items-center gap-1 font-semibold text-ok"><Check className="h-5 w-5" /> Vous êtes inscrit</span>
          )}
          {course.proprietaire && <Link to={`/my-courses/${course.id}/edit`} className="btn btn-primary">Modifier le cours</Link>}
        </div>
      </article>

      <section className="mt-10" aria-labelledby="ressources">
        <h2 id="ressources" className="text-2xl font-extrabold tracking-tight">Ressources</h2>
        {course.acces_ressources ? (
          course.ressources.length === 0 ? (
            <p className="mt-3 text-ink-soft">Aucune ressource pour le moment.</p>
          ) : (
            <ul className="mt-4 grid gap-2">
              {course.ressources.map((r) => <ResourceItem key={r.id} courseId={course.id} resource={r} />)}
            </ul>
          )
        ) : (
          <p className="mt-3 rounded border-2 border-dashed border-line bg-sheet px-4 py-6 text-ink-soft">
            Inscrivez-vous à ce cours pour accéder à ses ressources.
          </p>
        )}
      </section>

      {user.role === 'etudiant' && course.acces_ressources && <StudentQuizzes courseId={course.id} />}
    </main>
  );
}
