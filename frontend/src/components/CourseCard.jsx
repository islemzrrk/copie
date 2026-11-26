import { Link } from 'react-router-dom';
import { Check } from './Marks';

export const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;

export default function CourseCard({ course: c }) {
  return (
    <li className="flex flex-col rounded border-2 border-line bg-sheet p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="marker px-1 text-sm font-bold">{c.matiere}</span>
        <span className="text-sm text-ink-soft">{c.niveau}</span>
      </div>
      <h3 className="mt-2 text-lg font-bold leading-snug">{c.titre}</h3>
      <p className="mt-1 line-clamp-3 text-ink-soft">{c.description || 'Pas de description.'}</p>
      <p className="mt-3 text-sm text-ink-soft">
        Par {c.enseignant} · {plural(c.nb_ressources, 'ressource')}
      </p>
      {c.raisons && (
        <div className="mt-3 border-t-2 border-line pt-3">
          <p className="font-hand text-xl leading-none text-pen">Pourquoi ce cours ?</p>
          <ul className="mt-2 grid gap-1 text-sm">
            {c.raisons.map((raison) => <li key={raison}>{raison}</li>)}
          </ul>
        </div>
      )}
      <div className="mt-auto flex items-center gap-2 pt-4">
        {c.inscrit && (
          <span className="flex items-center gap-1 text-sm font-semibold text-ok">
            <Check className="h-4 w-4" /> Inscrit
          </span>
        )}
        <Link to={`/courses/${c.id}`} className="btn btn-ghost btn-sm ml-auto">Voir le cours</Link>
      </div>
    </li>
  );
}
