import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import CourseCard, { plural } from '../components/CourseCard';

const TABS = [
  ['pour-vous', 'Pour vous'],
  ['catalogue', 'Catalogue'],
  ['inscriptions', 'Mes inscriptions'],
];

export default function Courses() {
  const { user } = useAuth();
  const isStudent = user.role === 'etudiant';
  const [tab, setTab] = useState(isStudent ? 'pour-vous' : 'catalogue');
  const [matiere, setMatiere] = useState('');
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [matieres, setMatieres] = useState([]);
  const [courses, setCourses] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.reference().then((r) => setMatieres(r.matieres)).catch(() => {});
  }, []);

  // Recherche : on attend la fin de la saisie avant d'interroger l'API.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    const request =
      tab === 'pour-vous' ? api.recommendations() : tab === 'catalogue' ? api.courses({ matiere, q: search }) : api.enrolledCourses();
    request
      .then((data) => {
        if (!alive) return;
        setCourses(data.cours ?? data.courses);
        setQuizzes(data.quiz ?? []);
      })
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [tab, matiere, search]);

  const filtering = Boolean(matiere || search);
  const empty =
    tab === 'inscriptions'
      ? 'Vous n’êtes inscrit à aucun cours. Parcourez le catalogue pour commencer.'
      : tab === 'pour-vous'
        ? 'Aucun cours à vous recommander pour le moment. Inscrivez-vous à un cours : nous apprendrons ce qui vous intéresse.'
        : filtering
          ? 'Aucun cours ne correspond à votre recherche.'
          : 'Aucun cours publié pour le moment.';

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <h1 className="text-3xl font-extrabold tracking-tight">Cours</h1>
      <p className="mt-2 text-ink-soft">
        {isStudent && user.niveau
          ? `Cours de votre niveau : ${user.niveau.libelle}.`
          : 'Tous les cours publiés, tous niveaux confondus.'}
      </p>

      {isStudent && (
        <div role="tablist" aria-label="Affichage des cours" className="mt-6 flex flex-wrap gap-2">
          {TABS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => setTab(value)}
              className={`rounded border-2 px-4 py-2 font-semibold ${tab === value ? 'border-ink bg-mark/40' : 'border-line bg-paper text-ink-soft hover:text-ink'}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {tab === 'catalogue' && (
        <div className="mt-6 grid gap-3 sm:grid-cols-[1fr_16rem]">
          <div className="grid gap-1.5">
            <label htmlFor="recherche" className="font-semibold">Rechercher</label>
            <input id="recherche" className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Titre ou mot-clé" />
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="matiere" className="font-semibold">Matière</label>
            <select id="matiere" className="input" value={matiere} onChange={(e) => setMatiere(e.target.value)}>
              <option value="">Toutes les matières</option>
              {matieres.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}
            </select>
          </div>
        </div>
      )}

      {error && <p role="alert" className="mt-6 border-l-4 border-pen bg-sheet px-3 py-2 font-semibold text-pen">{error}</p>}

      {tab === 'pour-vous' && !loading && quizzes.length > 0 && (
        <section className="mt-8" aria-labelledby="quiz-reco">
          <h2 id="quiz-reco" className="text-2xl font-extrabold tracking-tight">Quiz à passer ou à retravailler</h2>
          <ul className="mt-4 grid gap-2">
            {quizzes.map((q) => (
              <li key={q.id} className="flex flex-wrap items-center gap-3 rounded border-2 border-line bg-sheet px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{q.titre}</p>
                  <p className="text-sm text-ink-soft">{q.cours} · {plural(q.nb_questions, 'question')}</p>
                  <p className="text-sm font-semibold text-pen">{q.raison}</p>
                </div>
                <Link to={`/quizzes/${q.id}`} className="btn btn-primary btn-sm">{q.priorite === 0 ? 'Réessayer' : 'Passer le quiz'}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tab === 'pour-vous' && !loading && courses.length > 0 && (
        <h2 className="mt-8 text-2xl font-extrabold tracking-tight">Cours recommandés</h2>
      )}

      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-live="polite">
        {!loading && !error && courses.length === 0 && (
          <li className="rounded border-2 border-dashed border-line bg-sheet px-4 py-10 text-center text-ink-soft sm:col-span-2 lg:col-span-3">{empty}</li>
        )}
        {courses.map((c) => <CourseCard key={c.id} course={c} />)}
      </ul>
      {loading && <p className="mt-6 text-ink-soft">Chargement…</p>}
    </main>
  );
}
