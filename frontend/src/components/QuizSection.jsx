import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { plural } from './CourseCard';

// Section « Quiz » de l'éditeur de cours : liste des quiz et génération automatique.
export default function QuizSection({ courseId }) {
  const navigate = useNavigate();
  const [quizzes, setQuizzes] = useState([]);
  const [count, setCount] = useState('8');
  const [duree, setDuree] = useState('10');
  const [error, setError] = useState('');
  const [generating, setGenerating] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      setQuizzes((await api.quizzes(courseId)).quizzes);
    } catch (err) {
      setError(err.message);
    }
  }, [courseId]);

  useEffect(() => { load(); }, [load]);

  const onGenerate = async (e) => {
    e.preventDefault();
    setError('');
    setGenerating(true);
    try {
      const quiz = await api.generateQuiz({ course_id: courseId, nb_questions: Number(count), duree_minutes: Number(duree) });
      navigate(`/my-courses/${courseId}/quizzes/${quiz.id}`, { state: { source: quiz.source, avertissement: quiz.avertissement } });
    } catch (err) {
      setError(err.message);
      setGenerating(false);
    }
  };

  const togglePublication = async (quiz) => {
    setBusyId(quiz.id);
    setError('');
    try {
      await api.setQuizPublication(quiz.id, !quiz.publie);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="mt-10" aria-labelledby="quiz-titre">
      <h2 id="quiz-titre" className="text-2xl font-extrabold tracking-tight">Quiz</h2>

      {quizzes.length === 0 ? (
        <p className="mt-3 text-ink-soft">Aucun quiz pour ce cours. Générez-en un ci-dessous.</p>
      ) : (
        <ul className="mt-4 grid gap-2">
          {quizzes.map((q) => (
            <li key={q.id} className="flex flex-wrap items-center gap-3 rounded border-2 border-line bg-sheet px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{q.titre}</p>
                <p className="text-sm text-ink-soft">
                  <span className={`font-bold ${q.publie ? 'text-ok' : 'text-pen'}`}>{q.publie ? 'Publié' : 'Brouillon'}</span>
                  {' · '}{plural(q.nb_questions, 'question')} · {q.duree_minutes} min
                </p>
              </div>
              <Link to={`/my-courses/${courseId}/quizzes/${q.id}`} className="btn btn-ghost btn-sm">Relire et modifier</Link>
              <button type="button" className="btn btn-primary btn-sm" disabled={busyId === q.id} onClick={() => togglePublication(q)}>
                {q.publie ? 'Dépublier' : 'Publier'}
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={onGenerate} className="mt-6 grid gap-4 rounded border-2 border-line bg-sheet p-4">
        <h3 className="font-bold">Générer un quiz automatiquement</h3>
        <p className="text-sm text-ink-soft">
          Le quiz est créé à partir de la description et des fichiers PDF, Word (.docx) ou texte du cours. Vous relirez et corrigerez chaque question avant de le publier.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <label htmlFor="nb" className="font-semibold">Nombre de questions</label>
            <select id="nb" className="input" value={count} onChange={(e) => setCount(e.target.value)}>
              {[5, 8, 10, 15].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="duree" className="font-semibold">Durée (minutes)</label>
            <input id="duree" type="number" min="1" max="180" className="input" value={duree} onChange={(e) => setDuree(e.target.value)} />
          </div>
        </div>
        {error && <p role="alert" className="border-l-4 border-pen bg-sheet px-3 py-2 font-semibold text-pen">{error}</p>}
        <div>
          <button type="submit" className="btn btn-primary" disabled={generating || !duree}>
            {generating ? 'Génération en cours…' : 'Générer le quiz'}
          </button>
          {generating && <p className="mt-2 text-sm text-ink-soft" role="status">Cela peut prendre jusqu’à une minute si l’IA est utilisée.</p>}
        </div>
      </form>
    </section>
  );
}
