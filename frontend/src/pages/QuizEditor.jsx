import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import Field from '../components/Field';
import { Check } from '../components/Marks';

const KINDS = { single: 'Choix unique', multiple: 'Choix multiples', boolean: 'Vrai ou faux', short: 'Réponse courte' };
const alertClass = 'border-l-4 border-pen bg-sheet px-3 py-2 font-semibold text-pen';

function QuestionEditor({ quizId, question, index, onSaved, onDeleted }) {
  const ids = (question.options || []).map((o) => o.id);
  const [enonce, setEnonce] = useState(question.enonce);
  const [explication, setExplication] = useState(question.explication || '');
  const [labels, setLabels] = useState((question.options || []).map((o) => o.label));
  const [bonnes, setBonnes] = useState(() => {
    if (question.type === 'short') return question.bonnes.join('\n');
    if (question.type === 'boolean') return question.bonnes[0];
    return question.bonnes.map((id) => ids.indexOf(id));
  });
  const [status, setStatus] = useState({ type: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const touch = () => setStatus({ type: '', message: '' });
  const multiple = question.type === 'multiple';

  const save = async () => {
    setBusy(true);
    const payload = { enonce, explication };
    if (question.type === 'single' || multiple) Object.assign(payload, { options: labels, bonnes });
    else if (question.type === 'boolean') payload.bonnes = [bonnes];
    else payload.bonnes = bonnes.split('\n').map((s) => s.trim()).filter(Boolean);
    try {
      onSaved(await api.updateQuestion(quizId, question.id, payload));
      setStatus({ type: 'ok', message: 'Question enregistrée.' });
    } catch (err) {
      setStatus({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await api.deleteQuestion(quizId, question.id);
      onDeleted(question.id);
    } catch (err) {
      setStatus({ type: 'error', message: err.message });
      setBusy(false);
    }
  };

  return (
    <li className="rounded border-2 border-line bg-sheet p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-hand text-2xl text-pen">Question {index + 1}</p>
        <p className="text-sm font-semibold text-ink-soft">{KINDS[question.type]}</p>
      </div>

      <div className="mt-3 grid gap-4">
        <div className="grid gap-1.5">
          <label htmlFor={`e-${question.id}`} className="font-semibold">Énoncé</label>
          <textarea id={`e-${question.id}`} rows={3} className="input" value={enonce} maxLength={500} onChange={(e) => { touch(); setEnonce(e.target.value); }} />
        </div>

        {(question.type === 'single' || multiple) && (
          <fieldset className="grid gap-2">
            <legend className="font-semibold">Options ({multiple ? 'cochez toutes les bonnes réponses' : 'choisissez la bonne réponse'})</legend>
            {labels.map((label, i) => (
              <div key={i} className="flex items-center gap-3">
                <input
                  type={multiple ? 'checkbox' : 'radio'}
                  name={`bonne-${question.id}`}
                  className="h-5 w-5 shrink-0 accent-(--ink)"
                  aria-label={`Option ${i + 1} : bonne réponse`}
                  checked={bonnes.includes(i)}
                  onChange={() => { touch(); setBonnes(multiple ? (bonnes.includes(i) ? bonnes.filter((x) => x !== i) : [...bonnes, i]) : [i]); }}
                />
                <input className="input" aria-label={`Texte de l’option ${i + 1}`} value={label} maxLength={200}
                  onChange={(e) => { touch(); setLabels(labels.map((l, j) => (j === i ? e.target.value : l))); }} />
              </div>
            ))}
          </fieldset>
        )}

        {question.type === 'boolean' && (
          <fieldset className="flex gap-6">
            <legend className="mb-1 font-semibold">L’affirmation est</legend>
            {[['true', 'Vraie'], ['false', 'Fausse']].map(([value, text]) => (
              <label key={value} className="flex items-center gap-2">
                <input type="radio" name={`bonne-${question.id}`} className="h-5 w-5 accent-(--ink)" checked={bonnes === value} onChange={() => { touch(); setBonnes(value); }} />
                {text}
              </label>
            ))}
          </fieldset>
        )}

        {question.type === 'short' && (
          <div className="grid gap-1.5">
            <label htmlFor={`s-${question.id}`} className="font-semibold">Réponses acceptées (une par ligne)</label>
            <textarea id={`s-${question.id}`} rows={3} className="input" value={bonnes} onChange={(e) => { touch(); setBonnes(e.target.value); }} />
            <p className="text-sm text-ink-soft">Les accents, majuscules et espaces en trop sont ignorés à la correction.</p>
          </div>
        )}

        <div className="grid gap-1.5">
          <label htmlFor={`x-${question.id}`} className="font-semibold">Explication affichée après la correction</label>
          <input id={`x-${question.id}`} className="input" value={explication} maxLength={500} onChange={(e) => { touch(); setExplication(e.target.value); }} />
        </div>

        <div aria-live="polite">
          {status.type === 'ok' && <p className="flex items-center gap-2 font-semibold text-ok"><Check className="h-5 w-5" />{status.message}</p>}
          {status.type === 'error' && <p role="alert" className={alertClass}>{status.message}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={save}>Enregistrer</button>
          {confirming ? (
            <>
              <span className="font-semibold text-pen">Supprimer cette question ?</span>
              <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={remove}>Oui, supprimer</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(false)}>Annuler</button>
            </>
          ) : (
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setConfirming(true)}>Supprimer</button>
          )}
        </div>
      </div>
    </li>
  );
}

export default function QuizEditor() {
  const { courseId, quizId } = useParams();
  const navigate = useNavigate();
  const generation = useLocation().state; // renseigné juste après une génération
  const [quiz, setQuiz] = useState(null);
  const [settings, setSettings] = useState({ titre: '', duree_minutes: '10', max_tentatives: '3' });
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const apply = useCallback((data) => {
    setQuiz(data);
    setSettings({ titre: data.titre, duree_minutes: String(data.duree_minutes), max_tentatives: String(data.max_tentatives) });
  }, []);

  useEffect(() => {
    api.quiz(quizId).then(apply).catch((err) => setError(err.message));
  }, [quizId, apply]);

  const saveSettings = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      apply(await api.updateQuiz(quizId, { titre: settings.titre, duree_minutes: Number(settings.duree_minutes), max_tentatives: Number(settings.max_tentatives) }));
      setSaved(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const togglePublication = async () => {
    setError('');
    setBusy(true);
    try {
      apply(await api.setQuizPublication(quizId, !quiz.publie));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const removeQuiz = async () => {
    try {
      await api.deleteQuiz(quizId);
      navigate(`/my-courses/${courseId}/edit`);
    } catch (err) {
      setError(err.message);
    }
  };

  const onSaved = (question) => setQuiz((q) => ({ ...q, questions: q.questions.map((x) => (x.id === question.id ? question : x)) }));
  const onDeleted = (id) => setQuiz((q) => ({ ...q, questions: q.questions.filter((x) => x.id !== id), publie: q.questions.length <= 1 ? false : q.publie }));
  const change = (e) => { setSaved(false); setSettings((s) => ({ ...s, [e.target.name]: e.target.value })); };

  if (!quiz) {
    return (
      <main className="mx-auto max-w-3xl px-5 py-12">
        {error ? <p role="alert" className={alertClass}>{error}</p> : <p>Chargement…</p>}
        <Link to={`/my-courses/${courseId}/edit`} className="btn btn-ghost mt-6">Retour au cours</Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-5 py-12">
      <Link to={`/my-courses/${courseId}/edit`} className="font-semibold underline decoration-pen decoration-2 underline-offset-4">Retour au cours</Link>
      <h1 className="mt-4 text-3xl font-extrabold tracking-tight">Relire le quiz</h1>
      <p className="mt-2 text-ink-soft">
        Cours : {quiz.cours_titre}. Statut : <span className={`font-bold ${quiz.publie ? 'text-ok' : 'text-pen'}`}>{quiz.publie ? 'Publié' : 'Brouillon'}</span>.
      </p>

      {generation?.source && (
        <p className="mt-4 rounded border-2 border-line bg-sheet px-3 py-2" role="status">
          {generation.source === 'ia'
            ? 'Quiz généré avec l’IA à partir de votre cours. Relisez chaque question avant de publier.'
            : 'Quiz généré avec la méthode locale (sans IA) : des phrases du cours deviennent des questions. Relisez attentivement chaque question, et corrigez-la si besoin, avant de publier.'}
          {generation.avertissement && <span className="mt-1 block font-semibold text-pen">{generation.avertissement}</span>}
        </p>
      )}

      <form onSubmit={saveSettings} className="mt-6 grid gap-4 rounded border-2 border-line bg-sheet p-4" noValidate>
        <h2 className="font-bold">Réglages</h2>
        <Field label="Titre" id="q-titre" name="titre" value={settings.titre} onChange={change} maxLength={150} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Durée (minutes)" id="q-duree" name="duree_minutes" type="number" min="1" max="180" value={settings.duree_minutes} onChange={change} />
          <Field label="Tentatives par élève" id="q-tentatives" name="max_tentatives" type="number" min="0" max="20" value={settings.max_tentatives} onChange={change} hint="0 = illimité." />
        </div>
        {saved && <p className="flex items-center gap-2 font-semibold text-ok" aria-live="polite"><Check className="h-5 w-5" /> Réglages enregistrés.</p>}
        <div><button type="submit" className="btn btn-ghost" disabled={busy}>Enregistrer les réglages</button></div>
      </form>

      {error && <p role="alert" className={`mt-5 ${alertClass}`}>{error}</p>}

      <h2 className="mt-10 text-2xl font-extrabold tracking-tight">Questions ({quiz.questions.length})</h2>
      {quiz.questions.length === 0 && <p className="mt-3 text-ink-soft">Ce quiz n’a plus de question. Supprimez-le et générez-en un autre.</p>}
      <ul className="mt-4 grid gap-4">
        {quiz.questions.map((q, i) => (
          <QuestionEditor key={q.id} quizId={quiz.id} question={q} index={i} onSaved={onSaved} onDeleted={onDeleted} />
        ))}
      </ul>

      <div className="mt-8 flex flex-wrap items-center gap-3 border-t-2 border-line pt-6">
        <button type="button" className="btn btn-primary" disabled={busy || quiz.questions.length === 0} onClick={togglePublication}>
          {quiz.publie ? 'Dépublier le quiz' : 'Publier le quiz'}
        </button>
        {confirming ? (
          <>
            <span className="font-semibold text-pen">Supprimer le quiz et ses résultats ?</span>
            <button type="button" className="btn btn-primary btn-sm" onClick={removeQuiz}>Oui, supprimer</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(false)}>Annuler</button>
          </>
        ) : (
          <button type="button" className="btn btn-ghost" onClick={() => setConfirming(true)}>Supprimer le quiz</button>
        )}
      </div>
    </main>
  );
}
