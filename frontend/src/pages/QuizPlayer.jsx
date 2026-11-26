import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import Choice from '../components/Choice';
import { Check, Cross } from '../components/Marks';

const KINDS = { single: 'Choix unique', multiple: 'Choix multiples', boolean: 'Vrai ou faux', short: 'Réponse courte' };
const alertClass = 'border-l-4 border-pen bg-sheet px-3 py-2 font-semibold text-pen';
const formatTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const labelsOf = (options, ids) => (ids || []).map((id) => options?.find((o) => o.id === id)?.label ?? id).join(', ');

// Une question de la copie
function QuestionField({ question: q, index, value, onChange }) {
  const multiple = q.type === 'multiple';
  return (
    <li className="rounded border-2 border-line bg-sheet p-4">
      <p className="font-hand text-2xl text-pen">Question {index + 1}</p>
      <fieldset className="mt-1">
        <legend className="text-sm text-ink-soft">{KINDS[q.type]}</legend>
        <p className="mt-1 text-lg font-bold leading-snug">{q.enonce}</p>
        {q.type === 'short' ? (
          <div className="mt-4">
            <label htmlFor={`r-${q.id}`} className="sr-only">Votre réponse</label>
            <input id={`r-${q.id}`} className="input" value={value || ''} placeholder="Écrivez votre réponse" autoComplete="off" onChange={(e) => onChange(e.target.value)} />
          </div>
        ) : (
          <div className="mt-4 grid gap-2">
            {q.options.map((o) => (
              <Choice
                key={o.id}
                type={multiple ? 'checkbox' : 'radio'}
                name={`q-${q.id}`}
                value={o.id}
                checked={multiple ? (value || []).includes(o.id) : value === o.id}
                onChange={() => onChange(multiple ? ((value || []).includes(o.id) ? value.filter((x) => x !== o.id) : [...(value || []), o.id]) : o.id)}
              >
                {o.label}
              </Choice>
            ))}
          </div>
        )}
      </fieldset>
    </li>
  );
}

export default function QuizPlayer() {
  const { quizId } = useParams();
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [session, setSession] = useState(null); // { attemptId, questions }
  const [answers, setAnswers] = useState({});
  const [remaining, setRemaining] = useState(0);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const endsAt = useRef(0);
  const answersRef = useRef({});
  const sessionRef = useRef(null);
  const submitting = useRef(false);
  const autoStopped = useRef(false);

  const loadInfo = useCallback(async () => {
    try {
      setInfo(await api.quiz(quizId));
    } catch (err) {
      setError(err.message);
    }
  }, [quizId]);

  useEffect(() => { loadInfo(); }, [loadInfo]);

  const submit = useCallback(async () => {
    if (submitting.current || !sessionRef.current) return;
    submitting.current = true;
    setBusy(true);
    try {
      const data = await api.submitQuiz(quizId, sessionRef.current.attemptId, answersRef.current);
      sessionRef.current = null;
      setSession(null);
      setResult(data);
      setError('');
      await loadInfo();
    } catch (err) {
      autoStopped.current = true; // on n'insiste pas automatiquement, l'élève peut réessayer
      submitting.current = false;
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }, [quizId, loadInfo]);

  // Minuteur : à zéro, la copie est rendue automatiquement.
  useEffect(() => {
    if (!session) return undefined;
    const tick = () => {
      const left = Math.max(0, Math.ceil((endsAt.current - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0 && !autoStopped.current) submit();
    };
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [session, submit]);

  const start = async () => {
    setBusy(true);
    setError('');
    try {
      const data = await api.startQuiz(quizId);
      answersRef.current = {};
      setAnswers({});
      submitting.current = false;
      autoStopped.current = false;
      endsAt.current = Date.now() + (data.duree_secondes - data.ecoule_secondes) * 1000;
      sessionRef.current = { attemptId: data.attempt_id, questions: data.questions };
      setResult(null);
      setSession(sessionRef.current);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const setAnswer = (questionId, value) => {
    answersRef.current = { ...answersRef.current, [questionId]: value };
    setAnswers(answersRef.current);
  };

  const back = info ? `/courses/${info.course.id}` : '/courses';

  // ----- Correction -----
  if (result) {
    return (
      <main className="mx-auto max-w-3xl px-5 py-12">
        <p className="font-hand text-2xl text-ink-soft">Votre note</p>
        <div className="relative mt-1 h-24 w-48">
          <svg className="absolute inset-0 h-full w-full text-pen" viewBox="0 0 200 100" fill="none" aria-hidden="true">
            <ellipse className="draw-long" cx="100" cy="50" rx="94" ry="43" stroke="currentColor" strokeWidth="3" strokeLinecap="round" transform="rotate(-6 100 50)" />
          </svg>
          <p className="absolute inset-0 grid -rotate-6 place-items-center font-hand text-7xl font-bold text-pen">{result.score}/{result.total}</p>
        </div>
        {result.hors_delai && <p className="mt-3 font-semibold text-pen">La copie a été rendue après la fin du temps imparti.</p>}

        <h1 className="mt-6 text-2xl font-extrabold tracking-tight">Correction</h1>
        <ul className="mt-4 grid gap-3">
          {result.corrections.map((c, i) => {
            const given = c.type === 'short' ? c.donnee : labelsOf(c.options, Array.isArray(c.donnee) ? c.donnee : c.donnee ? [c.donnee] : []);
            const expected = c.type === 'short' ? c.bonnes.join(' / ') : labelsOf(c.options, c.bonnes);
            return (
              <li key={c.id} className="rounded border-2 border-line bg-sheet p-4">
                <div className="flex items-start gap-3">
                  {c.correct ? <Check className="mt-1 h-6 w-6 shrink-0 text-ok" /> : <Cross className="mt-1 h-6 w-6 shrink-0 text-pen" />}
                  <div className="grid gap-1">
                    <p className="font-bold leading-snug"><span className="sr-only">{c.correct ? 'Juste. ' : 'Faux. '}</span>{i + 1}. {c.enonce}</p>
                    <p className="text-sm">Votre réponse : <span className="font-semibold">{given || 'aucune réponse'}</span></p>
                    {!c.correct && <p className="text-sm">Bonne réponse : <span className="marker px-1 font-semibold">{expected}</span></p>}
                    {c.explication && <p className="text-sm text-ink-soft">{c.explication}</p>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="mt-8 flex flex-wrap gap-3">
          {info && (info.restantes === null || info.restantes > 0) && <button type="button" className="btn btn-primary" onClick={start} disabled={busy}>Refaire le quiz</button>}
          <Link to={back} className="btn btn-ghost">Retour au cours</Link>
        </div>
        {error && <p role="alert" className={`mt-5 ${alertClass}`}>{error}</p>}
      </main>
    );
  }

  // ----- Passage du quiz -----
  if (session) {
    const urgent = remaining <= 30;
    return (
      <main className="mx-auto max-w-3xl px-5 pb-12">
        <div className="sticky top-14 z-10 -mx-5 border-b-2 border-ink bg-paper px-5 py-3">
          <div className="flex items-baseline justify-between gap-3">
            <p className="truncate font-bold">{info?.titre}</p>
            <p role="timer" className={`text-xl font-extrabold tabular-nums ${urgent ? 'text-pen' : ''}`}>{formatTime(remaining)}</p>
          </div>
        </div>

        <ul className="mt-6 grid gap-4">
          {session.questions.map((q, i) => (
            <QuestionField key={q.id} question={q} index={i} value={answers[q.id]} onChange={(v) => setAnswer(q.id, v)} />
          ))}
        </ul>

        {error && <p role="alert" className={`mt-5 ${alertClass}`}>{error}</p>}
        <div className="mt-6">
          <button type="button" className="btn btn-primary" onClick={submit} disabled={busy}>
            {busy ? 'Envoi…' : 'Rendre ma copie'}
          </button>
        </div>
      </main>
    );
  }

  // ----- Présentation -----
  if (!info) {
    return (
      <main className="mx-auto max-w-3xl px-5 py-12">
        {error ? <p role="alert" className={alertClass}>{error}</p> : <p>Chargement…</p>}
        <Link to="/courses" className="btn btn-ghost mt-6">Retour aux cours</Link>
      </main>
    );
  }

  const noAttemptLeft = info.restantes === 0;
  return (
    <main className="mx-auto max-w-3xl px-5 py-12">
      <Link to={back} className="font-semibold underline decoration-pen decoration-2 underline-offset-4">Retour au cours</Link>
      <div className="sheet mt-5 py-8 pl-12 pr-5 sm:pl-[76px] sm:pr-8">
        <p className="font-hand text-3xl text-pen">{info.course.titre}</p>
        <h1 className="mt-1 text-3xl font-extrabold leading-tight tracking-tight">{info.titre}</h1>
        <p className="mt-3 text-ink-soft">
          {info.nb_questions} question{info.nb_questions > 1 ? 's' : ''} · {info.duree_minutes} minute{info.duree_minutes > 1 ? 's' : ''} ·{' '}
          {info.restantes === null ? 'tentatives illimitées' : `${info.restantes} tentative${info.restantes > 1 ? 's' : ''} restante${info.restantes > 1 ? 's' : ''}`}
        </p>
        <p className="mt-3">Le minuteur démarre au clic. À zéro, votre copie est rendue automatiquement.</p>

        {error && <p role="alert" className={`mt-5 ${alertClass}`}>{error}</p>}
        <div className="mt-6">
          {noAttemptLeft ? (
            <p className="font-semibold text-pen">Vous avez utilisé toutes vos tentatives.</p>
          ) : (
            <button type="button" className="btn btn-primary" onClick={start} disabled={busy}>Commencer le quiz</button>
          )}
        </div>
      </div>

      {info.tentatives.length > 0 && (
        <section className="mt-10" aria-labelledby="historique">
          <h2 id="historique" className="text-2xl font-extrabold tracking-tight">Mes tentatives</h2>
          <ul className="mt-4 grid gap-2">
            {info.tentatives.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded border-2 border-line bg-sheet px-3 py-2">
                <span className="text-ink-soft">{new Date(t.fin).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}{t.hors_delai ? ' · hors délai' : ''}</span>
                <span className="font-hand text-3xl font-bold text-pen">{t.score}/{t.total}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
