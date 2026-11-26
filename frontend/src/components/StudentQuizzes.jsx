import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { plural } from './CourseCard';

// Quiz publiés d'un cours, pour l'élève inscrit.
export default function StudentQuizzes({ courseId }) {
  const [quizzes, setQuizzes] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.quizzes(courseId).then((d) => setQuizzes(d.quizzes)).catch((err) => setError(err.message));
  }, [courseId]);

  return (
    <section className="mt-10" aria-labelledby="quiz-eleve">
      <h2 id="quiz-eleve" className="text-2xl font-extrabold tracking-tight">Quiz</h2>
      {error && <p role="alert" className="mt-3 border-l-4 border-pen bg-sheet px-3 py-2 font-semibold text-pen">{error}</p>}
      {quizzes && quizzes.length === 0 && <p className="mt-3 text-ink-soft">Aucun quiz disponible pour le moment.</p>}
      {quizzes && quizzes.length > 0 && (
        <ul className="mt-4 grid gap-2">
          {quizzes.map((q) => (
            <li key={q.id} className="flex flex-wrap items-center gap-3 rounded border-2 border-line bg-sheet px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{q.titre}</p>
                <p className="text-sm text-ink-soft">
                  {plural(q.nb_questions, 'question')} · {q.duree_minutes} min
                  {q.tentatives_utilisees > 0 && q.meilleur_score !== null && ` · meilleur score : ${q.meilleur_score}/${q.nb_questions}`}
                </p>
              </div>
              <Link to={`/quizzes/${q.id}`} className="btn btn-primary btn-sm">
                {q.tentatives_utilisees > 0 ? 'Voir ou refaire' : 'Passer le quiz'}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
